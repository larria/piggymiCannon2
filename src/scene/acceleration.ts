/// <reference types="@webgpu/types" />
import {
  FLOATS,
  MAX_SPRITES,
  Finish,
  portraitLayers,
  imageSize,
  type AtlasImage,
  type Painter
} from './sprites';

// Instanced sprites, premultiplied through sampling and blending. The atlas
// stays resident. Per-frame writes are 64 bytes per sprite plus the viewport.
const stride = FLOATS * 4;
const wgsl = `
struct Varyings {
  @builtin(position) position: vec4f,
  @location(0) local: vec2f,
  @location(1) region: vec4f,
  @location(2) @interpolate(flat) fx: vec4f
}
@group(0) @binding(0) var art: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> scale: vec2f;
@group(0) @binding(3) var<uniform> facing: array<vec4f,${portraitLayers.length}>;
@vertex fn scene(@builtin(vertex_index) index: u32, @location(0) rect: vec4f,
    @location(1) region: vec4f, @location(2) rotation: vec4f, @location(3) fx: vec4f) -> Varyings {
  let uv=array<vec2f,6>(vec2f(0,0),vec2f(1,0),vec2f(0,1),vec2f(0,1),vec2f(1,0),vec2f(1,1))[index];
  let p=(uv-rotation.zw)*rect.zw;
  let rotated=p*rotation.x+vec2f(-p.y,p.x)*rotation.y;
  let clip=(rect.xy+rotation.zw*rect.zw+rotated)*scale+vec2f(-1,1);
  return Varyings(vec4f(clip,0,1),uv,region,fx);
}
@fragment fn light(in:Varyings) -> @location(0) vec4f {
  var uv=in.local;
  let mode=in.fx.y;
  let t=in.fx.z;
  let intensity=in.fx.w;
  var shine=0.;
  if(mode==1.) {
    let ray=(uv.x-.32)/(uv.y+1.05);
    let shafts=sin(39.*ray+.38*t)+.5*sin(85.*ray-.31*t)+.3*cos(167.*ray+.5*t);
    let fade=1.-smoothstep(.08,.68,length((uv-vec2f(.36,.11))*vec2f(1.08,.72)));
    shine=(.071+.075*max(shafts,0.))*fade;
  }else if(mode==2.) {
    let gust=sin(36.*uv.x+t)*.64+sin(83.*uv.x+1.32*t)*.36;
    uv.x+=gust*.0016*smoothstep(.78,1.,uv.y)*intensity;
    shine=.043*max(gust,0.)*smoothstep(.62,1.,uv.y);
  }else if(mode==3.) {
    let strip=abs(uv.x+.28*uv.y-t);
    shine=(1.-smoothstep(.01,.13,strip))*.37;
  }else if(mode==4.) {
    let fold=sin(uv.x*12.-t+uv.y*3.);
    uv.y+=fold*.023*uv.x*intensity;
    shine=.095*max(fold,0.);
  }
  let texel=textureSampleLevel(art,linearSampler,in.region.xy+clamp(uv,vec2f(0),vec2f(1))*in.region.zw,0.);
  var lit=texel.rgb+vec3f(1.,.87,.57)*shine*intensity*texel.a;
  if(mode>=${Finish.Studio}.) {
    let r=facing[u32(max(0.,mode-${Finish.Portrait}.))];
    let m=textureSampleLevel(art,linearSampler,r.xy+uv*r.zw,0.).rgb;
    let xy=m.rg*2.-1.;
    let n=normalize(vec3f(xy,sqrt(max(.001,1.-dot(xy,xy)))));
    var halfDir=normalize(vec3f(t,intensity,1.));
    if(mode==${Finish.Studio}.) {
      let day=smoothstep(.04,.83,intensity);
      let moon=1.-smoothstep(-.84,-.14,intensity);
      let dusk=1.-day-moon;
      let key=normalize(vec3f(1.55*t,.16+.93*abs(intensity),.51+day*.16));
      halfDir=normalize(key+vec3f(0.,0.,1.));
      let diffuse=smoothstep(-.49,.96,dot(n,key));
      let rimLight=(1.-n.z)*max(dot(n.xy,key.xy)+.17,0.);
      let ambient=vec3f(.66,.71,.8)*day+vec3f(.65,.39,.48)*dusk+vec3f(.31,.375,.609)*moon;
      let keyColor=vec3f(1.,.91,.72)*day+vec3f(1.,.535,.179)*dusk+vec3f(.48,.76,1.)*moon;
      let reflected=vec3f(.19,.32,.48)*day+vec3f(.71,.22,.14)*dusk+vec3f(.13,.32,.69)*moon;
      let edgeGain=(1.-n.z)*(1.-n.z);
      lit=texel.rgb*(ambient+diffuse*keyColor*(.392+.34*dusk+.131*moon));
      lit+=texel.a*(keyColor*rimLight*(.26+.46*dusk+.32*moon)+reflected*.36*edgeGain);
    }
    let sheen=clamp(dot(n,halfDir),0.,1.);
    let edge=(1.-n.z)*(1.-n.z);
    let rim=max(0.,dot(n.xy,halfDir.xy)+.12)*edge;
    let glint=m.b*(.12*pow(sheen,14.)+.56*pow(sheen,134.));
    let strip=abs(n.x-halfDir.x+.29*(n.y-halfDir.y));
    let windowLight=smoothstep(.73,.97,m.b)*(1.-smoothstep(.012,.083,strip))*(.55+.45*n.y);
    let warm=vec3f(1.,.81,.52)*(.027*sheen*sheen+.29*rim);
    let sky=vec3f(.52,.82,1.)*(.24*windowLight+.064*m.b*edge);
    lit+=(warm+sky+vec3f(glint))*texel.a;
    if(mode==${Finish.Studio}.) {
      // Soft shoulder keeps the white cheek fibres visible in the day key.
      let high=max(vec3f(0.),lit/max(.001,texel.a)-vec3f(.818));
      lit+=texel.a*(.182*(vec3f(1.)-exp(high*(-5.495)))-high);
    }
  }
  return vec4f(min(lit,vec3f(texel.a)),texel.a)*in.fx.x;
}`;

export async function webGPU(
  canvas: HTMLCanvasElement,
  image: AtlasImage,
  normals: Float32Array<ArrayBuffer>,
  lost: () => void
): Promise<Painter> {
  const adapter = await navigator.gpu.requestAdapter({powerPreference: 'low-power'});
  if (!adapter) throw Error('No adapter');
  const device = await adapter.requestDevice();
  let alive = true;
  const ctx = canvas.getContext('webgpu');
  const dispose = () => {
    if (!alive) return;
    alive = false;
    ctx?.unconfigure();
    device.destroy();
  };
  const onLost = () => {
    if (alive) lost();
  };
  void device.lost.then(onLost);
  device.addEventListener('uncapturederror', onLost);
  try {
    if (!ctx) throw Error('Missing WebGPU canvas');
    const format = navigator.gpu.getPreferredCanvasFormat();
    ctx.configure({device, format, alphaMode: 'premultiplied'});
    const module = device.createShaderModule({label: 'Sunlight, fabric and portrait materials', code: wgsl});
    const blend: GPUBlendComponent = {srcFactor: 'one', dstFactor: 'one-minus-src-alpha'};
    const pipeline = await device.createRenderPipelineAsync({
      layout: 'auto',
      vertex: {
        module,
        entryPoint: 'scene',
        buffers: [
          {
            arrayStride: stride,
            stepMode: 'instance',
            attributes: [0, 1, 2, 3].map(shaderLocation => ({
              shaderLocation,
              format: 'float32x4',
              offset: 16 * shaderLocation
            }))
          }
        ]
      },
      fragment: {module, entryPoint: 'light', targets: [{format, blend: {color: blend, alpha: blend}}]}
    });
    const size = imageSize(image);
    const texture = device.createTexture({
      size,
      format: 'rgba8unorm',
      usage: GPUTextureUsage.TEXTURE_BINDING | GPUTextureUsage.COPY_DST | GPUTextureUsage.RENDER_ATTACHMENT
    });
    device.queue.copyExternalImageToTexture({source: image}, {texture, premultipliedAlpha: true}, size);
    const instances = device.createBuffer({
      size: stride * MAX_SPRITES,
      usage: GPUBufferUsage.VERTEX | GPUBufferUsage.COPY_DST
    });
    const view = device.createBuffer({size: 8, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST});
    const regions = device.createBuffer({
      size: normals.byteLength,
      usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST
    });
    device.queue.writeBuffer(regions, 0, normals);
    const bindings = device.createBindGroup({
      layout: pipeline.getBindGroupLayout(0),
      entries: [
        {binding: 0, resource: texture.createView()},
        {binding: 1, resource: device.createSampler({magFilter: 'linear', minFilter: 'linear'})},
        {binding: 2, resource: {buffer: view}},
        {binding: 3, resource: {buffer: regions}}
      ]
    });
    const scale = new Float32Array(2);
    return {
      driver: 'webgpu',
      canvas,
      dispose,
      upload(source, width, height, facets) {
        device.queue.copyExternalImageToTexture({source}, {texture, premultipliedAlpha: true}, [
          width,
          height
        ]);
        device.queue.writeBuffer(regions, 0, facets);
      },
      paint({width, height, data, count}) {
        scale[0] = 2 / width;
        scale[1] = -2 / height;
        device.queue.writeBuffer(view, 0, scale);
        device.queue.writeBuffer(instances, 0, data, 0, count * FLOATS);
        const encoder = device.createCommandEncoder();
        const pass = encoder.beginRenderPass({
          colorAttachments: [
            {
              view: ctx.getCurrentTexture().createView(),
              clearValue: [0, 0, 0, 0],
              loadOp: 'clear',
              storeOp: 'store'
            }
          ]
        });
        pass.setPipeline(pipeline);
        pass.setBindGroup(0, bindings);
        pass.setVertexBuffer(0, instances);
        pass.draw(6, count);
        pass.end();
        device.queue.submit([encoder.finish()]);
      }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}

const vertex = `#version 300 es
layout(location=0) in vec4 rect;
layout(location=1) in vec4 region;
layout(location=2) in vec4 rotation;
layout(location=3) in vec4 fx;
uniform vec2 scale;
out vec2 local;
out vec4 tile;
flat out vec4 light;
void main() {
  vec2 uv=vec2[6](vec2(0,0),vec2(1,0),vec2(0,1),vec2(0,1),vec2(1,0),vec2(1,1))[gl_VertexID];
  vec2 p=(uv-rotation.zw)*rect.zw;
  vec2 rotated=p*rotation.x+vec2(-p.y,p.x)*rotation.y;
  gl_Position=vec4((rect.xy+rotation.zw*rect.zw+rotated)*scale+vec2(-1,1),0,1);
  local=uv; tile=region; light=fx;
}`;
const fragment = `#version 300 es
precision highp float;
uniform sampler2D art;
uniform vec4 facing[${portraitLayers.length}];
in vec2 local;
in vec4 tile;
flat in vec4 light;
out vec4 color;
void main(){
  vec2 uv=local;
  float mode=light.y, t=light.z, intensity=light.w, shine=0.;
  if(mode==1.) {
    float ray=(uv.x-.32)/(uv.y+1.05);
    float shafts=sin(39.*ray+.38*t)+.5*sin(85.*ray-.31*t)+.3*cos(167.*ray+.5*t);
    float fade=1.-smoothstep(.08,.68,length((uv-vec2(.36,.11))*vec2(1.08,.72)));
    shine=(.071+.075*max(shafts,0.))*fade;
  }else if(mode==2.) {
    float gust=sin(36.*uv.x+t)*.64+sin(83.*uv.x+1.32*t)*.36;
    uv.x+=gust*.0016*smoothstep(.78,1.,uv.y)*intensity;
    shine=.043*max(gust,0.)*smoothstep(.62,1.,uv.y);
  }else if(mode==3.) {
    float strip=abs(uv.x+.28*uv.y-t);
    shine=(1.-smoothstep(.01,.13,strip))*.37;
  }else if(mode==4.) {
    float fold=sin(uv.x*12.-t+uv.y*3.);
    uv.y+=fold*.023*uv.x*intensity;
    shine=.095*max(fold,0.);
  }
  vec4 texel=texture(art,tile.xy+clamp(uv,0.,1.)*tile.zw);
  vec3 lit=texel.rgb+vec3(1.,.87,.57)*shine*intensity*texel.a;
  if(mode>=${Finish.Studio}.) {
    vec4 r=facing[int(max(0.,mode-${Finish.Portrait}.))];
    vec3 m=textureLod(art,r.xy+uv*r.zw,0.).rgb;
    vec2 xy=m.rg*2.-1.;
    vec3 n=normalize(vec3(xy,sqrt(max(.001,1.-dot(xy,xy)))));
    vec3 halfDir=normalize(vec3(t,intensity,1.));
    if(mode==${Finish.Studio}.) {
      float day=smoothstep(.04,.83,intensity);
      float moon=1.-smoothstep(-.84,-.14,intensity);
      float dusk=1.-day-moon;
      vec3 key=normalize(vec3(1.55*t,.16+.93*abs(intensity),.51+day*.16));
      halfDir=normalize(key+vec3(0.,0.,1.));
      float diffuse=smoothstep(-.49,.96,dot(n,key));
      float rimLight=(1.-n.z)*max(dot(n.xy,key.xy)+.17,0.);
      vec3 ambient=vec3(.66,.71,.8)*day+vec3(.65,.39,.48)*dusk+vec3(.31,.375,.609)*moon;
      vec3 keyColor=vec3(1.,.91,.72)*day+vec3(1.,.535,.179)*dusk+vec3(.48,.76,1.)*moon;
      vec3 reflected=vec3(.19,.32,.48)*day+vec3(.71,.22,.14)*dusk+vec3(.13,.32,.69)*moon;
      float edgeGain=(1.-n.z)*(1.-n.z);
      lit=texel.rgb*(ambient+diffuse*keyColor*(.392+.34*dusk+.131*moon));
      lit+=texel.a*(keyColor*rimLight*(.26+.46*dusk+.32*moon)+reflected*.36*edgeGain);
    }
    float sheen=clamp(dot(n,halfDir),0.,1.);
    float edge=(1.-n.z)*(1.-n.z);
    float rim=max(0.,dot(n.xy,halfDir.xy)+.12)*edge;
    float glint=m.b*(.12*pow(sheen,14.)+.56*pow(sheen,134.));
    float strip=abs(n.x-halfDir.x+.29*(n.y-halfDir.y));
    float windowLight=smoothstep(.73,.97,m.b)*(1.-smoothstep(.012,.083,strip))*(.55+.45*n.y);
    vec3 warm=vec3(1.,.81,.52)*(.027*sheen*sheen+.29*rim);
    vec3 sky=vec3(.52,.82,1.)*(.24*windowLight+.064*m.b*edge);
    lit+=(warm+sky+vec3(glint))*texel.a;
    if(mode==${Finish.Studio}.) {
      // Soft shoulder keeps the white cheek fibres visible in the day key.
      vec3 high=max(vec3(0.),lit/max(.001,texel.a)-vec3(.818));
      lit+=texel.a*(.182*(vec3(1.)-exp(high*(-5.495)))-high);
    }
  }
  color=vec4(min(lit,vec3(texel.a)),texel.a)*light.x;
}`;

export function webGL(
  canvas: HTMLCanvasElement,
  image: AtlasImage,
  normals: Float32Array<ArrayBuffer>,
  lost: () => void
): Painter {
  const gl = canvas.getContext('webgl2', {
    alpha: true,
    premultipliedAlpha: true,
    antialias: false,
    depth: false,
    powerPreference: 'low-power'
  });
  if (!gl) throw Error('Missing WebGL 2');
  const program = gl.createProgram()!,
    tex = gl.createTexture(),
    instances = gl.createBuffer();
  const dispose = () => {
    canvas.removeEventListener('webglcontextlost', lost);
    gl.deleteProgram(program);
    gl.deleteTexture(tex);
    gl.deleteBuffer(instances);
  };
  try {
    for (const [type, code] of [
      [gl.VERTEX_SHADER, vertex],
      [gl.FRAGMENT_SHADER, fragment]
    ] as const) {
      const shader = gl.createShader(type)!;
      gl.shaderSource(shader, code);
      gl.compileShader(shader);
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS))
      throw Error(gl.getProgramInfoLog(program) ?? 'Shader failed');
    gl.useProgram(program);
    const facing = gl.getUniformLocation(program, 'facing[0]');
    gl.uniform4fv(facing, normals);
    gl.bindBuffer(gl.ARRAY_BUFFER, instances);
    gl.bufferData(gl.ARRAY_BUFFER, MAX_SPRITES * stride, gl.DYNAMIC_DRAW);
    for (let i = 0; i < 4; i++) {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, 4, gl.FLOAT, false, stride, i * 16);
      gl.vertexAttribDivisor(i, 1);
    }
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL initialization failed');
    const scale = gl.getUniformLocation(program, 'scale');
    canvas.addEventListener('webglcontextlost', lost);
    return {
      canvas,
      driver: 'webgl2',
      dispose,
      upload(source, width, height, facets) {
        gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, width, height, gl.RGBA, gl.UNSIGNED_BYTE, source);
        gl.uniform4fv(facing, facets);
      },
      paint({width, height, count, data}) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(scale, 2 / width, -2 / height);
        gl.bufferSubData(gl.ARRAY_BUFFER, 0, data, 0, count * FLOATS);
        gl.drawArraysInstanced(gl.TRIANGLES, 0, 6, count);
      }
    };
  } catch (error) {
    dispose();
    throw error;
  }
}
