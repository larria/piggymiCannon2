import{p as z,F as n,M as k,a as P,i as L}from"./web-select-BttlFSWY.js";import"./display-DCuUaHx2.js";const p=P*4,_=`
struct Varyings {
  @builtin(position) position: vec4f,
  @location(0) local: vec2f,
  @location(1) region: vec4f,
  @location(2) @interpolate(flat) fx: vec4f
}
@group(0) @binding(0) var art: texture_2d<f32>;
@group(0) @binding(1) var linearSampler: sampler;
@group(0) @binding(2) var<uniform> scale: vec2f;
@group(0) @binding(3) var<uniform> facing: array<vec4f,${z.length}>;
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
  if(mode>=${n.Studio}.) {
    let r=facing[u32(max(0.,mode-${n.Portrait}.))];
    let m=textureSampleLevel(art,linearSampler,r.xy+uv*r.zw,0.).rgb;
    let xy=m.rg*2.-1.;
    let n=normalize(vec3f(xy,sqrt(max(.001,1.-dot(xy,xy)))));
    var halfDir=normalize(vec3f(t,intensity,1.));
    if(mode==${n.Studio}.) {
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
    if(mode==${n.Studio}.) {
      // Soft shoulder keeps the white cheek fibres visible in the day key.
      let high=max(vec3f(0.),lit/max(.001,texel.a)-vec3f(.818));
      lit+=texel.a*(.182*(vec3f(1.)-exp(high*(-5.495)))-high);
    }
  }
  return vec4f(min(lit,vec3f(texel.a)),texel.a)*in.fx.x;
}`;async function N(o,g,x,h){const e=await navigator.gpu.requestAdapter({powerPreference:"low-power"});if(!e)throw Error("No adapter");const t=await e.requestDevice();let c=!0;const l=o.getContext("webgpu"),d=()=>{c&&(c=!1,l?.unconfigure(),t.destroy())},s=()=>{c&&h()};t.lost.then(s),t.addEventListener("uncapturederror",s);try{if(!l)throw Error("Missing WebGPU canvas");const f=navigator.gpu.getPreferredCanvasFormat();l.configure({device:t,format:f,alphaMode:"premultiplied"});const r=t.createShaderModule({label:"Sunlight, fabric and portrait materials",code:_}),a={srcFactor:"one",dstFactor:"one-minus-src-alpha"},i=await t.createRenderPipelineAsync({layout:"auto",vertex:{module:r,entryPoint:"scene",buffers:[{arrayStride:p,stepMode:"instance",attributes:[0,1,2,3].map(v=>({shaderLocation:v,format:"float32x4",offset:16*v}))}]},fragment:{module:r,entryPoint:"light",targets:[{format:f,blend:{color:a,alpha:a}}]}}),u=L(g),b=t.createTexture({size:u,format:"rgba8unorm",usage:GPUTextureUsage.TEXTURE_BINDING|GPUTextureUsage.COPY_DST|GPUTextureUsage.RENDER_ATTACHMENT});t.queue.copyExternalImageToTexture({source:g},{texture:b,premultipliedAlpha:!0},u);const R=t.createBuffer({size:p*k,usage:GPUBufferUsage.VERTEX|GPUBufferUsage.COPY_DST}),U=t.createBuffer({size:8,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST}),w=t.createBuffer({size:x.byteLength,usage:GPUBufferUsage.UNIFORM|GPUBufferUsage.COPY_DST});t.queue.writeBuffer(w,0,x);const D=t.createBindGroup({layout:i.getBindGroupLayout(0),entries:[{binding:0,resource:b.createView()},{binding:1,resource:t.createSampler({magFilter:"linear",minFilter:"linear"})},{binding:2,resource:{buffer:U}},{binding:3,resource:{buffer:w}}]}),E=new Float32Array(2);return{driver:"webgpu",canvas:o,dispose:d,upload(v,T,S,y){t.queue.copyExternalImageToTexture({source:v},{texture:b,premultipliedAlpha:!0},[T,S]),t.queue.writeBuffer(w,0,y)},paint({width:v,height:T,data:S,count:y}){E[0]=2/v,E[1]=-2/T,t.queue.writeBuffer(U,0,E),t.queue.writeBuffer(R,0,S,0,y*P);const A=t.createCommandEncoder(),m=A.beginRenderPass({colorAttachments:[{view:l.getCurrentTexture().createView(),clearValue:[0,0,0,0],loadOp:"clear",storeOp:"store"}]});m.setPipeline(i),m.setBindGroup(0,D),m.setVertexBuffer(0,R),m.draw(6,y),m.end(),t.queue.submit([A.finish()])}}}catch(f){throw d(),f}}const B=`#version 300 es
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
}`,G=`#version 300 es
precision highp float;
uniform sampler2D art;
uniform vec4 facing[${z.length}];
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
  if(mode>=${n.Studio}.) {
    vec4 r=facing[int(max(0.,mode-${n.Portrait}.))];
    vec3 m=textureLod(art,r.xy+uv*r.zw,0.).rgb;
    vec2 xy=m.rg*2.-1.;
    vec3 n=normalize(vec3(xy,sqrt(max(.001,1.-dot(xy,xy)))));
    vec3 halfDir=normalize(vec3(t,intensity,1.));
    if(mode==${n.Studio}.) {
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
    if(mode==${n.Studio}.) {
      // Soft shoulder keeps the white cheek fibres visible in the day key.
      vec3 high=max(vec3(0.),lit/max(.001,texel.a)-vec3(.818));
      lit+=texel.a*(.182*(vec3(1.)-exp(high*(-5.495)))-high);
    }
  }
  color=vec4(min(lit,vec3(texel.a)),texel.a)*light.x;
}`;function C(o,g,x,h){const e=o.getContext("webgl2",{alpha:!0,premultipliedAlpha:!0,antialias:!1,depth:!1,powerPreference:"low-power"});if(!e)throw Error("Missing WebGL 2");const t=e.createProgram(),c=e.createTexture(),l=e.createBuffer(),d=()=>{o.removeEventListener("webglcontextlost",h),e.deleteProgram(t),e.deleteTexture(c),e.deleteBuffer(l)};try{for(const[r,a]of[[e.VERTEX_SHADER,B],[e.FRAGMENT_SHADER,G]]){const i=e.createShader(r);e.shaderSource(i,a),e.compileShader(i),e.attachShader(t,i),e.deleteShader(i)}if(e.linkProgram(t),!e.getProgramParameter(t,e.LINK_STATUS))throw Error(e.getProgramInfoLog(t)??"Shader failed");e.useProgram(t);const s=e.getUniformLocation(t,"facing[0]");e.uniform4fv(s,x),e.bindBuffer(e.ARRAY_BUFFER,l),e.bufferData(e.ARRAY_BUFFER,k*p,e.DYNAMIC_DRAW);for(let r=0;r<4;r++)e.enableVertexAttribArray(r),e.vertexAttribPointer(r,4,e.FLOAT,!1,p,r*16),e.vertexAttribDivisor(r,1);if(e.bindTexture(e.TEXTURE_2D,c),e.pixelStorei(e.UNPACK_PREMULTIPLY_ALPHA_WEBGL,!0),e.texImage2D(e.TEXTURE_2D,0,e.RGBA,e.RGBA,e.UNSIGNED_BYTE,g),e.texParameteri(e.TEXTURE_2D,e.TEXTURE_MIN_FILTER,e.LINEAR),e.enable(e.BLEND),e.blendFunc(e.ONE,e.ONE_MINUS_SRC_ALPHA),e.isContextLost()||e.getError()!==e.NO_ERROR)throw Error("WebGL initialization failed");const f=e.getUniformLocation(t,"scale");return o.addEventListener("webglcontextlost",h),{canvas:o,driver:"webgl2",dispose:d,upload(r,a,i,u){e.texSubImage2D(e.TEXTURE_2D,0,0,0,a,i,e.RGBA,e.UNSIGNED_BYTE,r),e.uniform4fv(s,u)},paint({width:r,height:a,count:i,data:u}){e.viewport(0,0,o.width,o.height),e.clear(e.COLOR_BUFFER_BIT),e.uniform2f(f,2/r,-2/a),e.bufferSubData(e.ARRAY_BUFFER,0,u,0,i*P),e.drawArraysInstanced(e.TRIANGLES,0,6,i)}}}catch(s){throw d(),s}}export{C as webGL,N as webGPU};
