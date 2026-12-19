"""Bake camera-space facing and gloss for a light that can follow the viewer.

RG store the horizontal and upward components of the unit normal. The visible
hemisphere faces the camera, so the browser can recover the third component.
Blue stores the mask for highlights on glass, enamel, eyes and brass.
"""

from kit import params

if "turn" in params:
    from crew import *

    portrait_camera()
else:
    from plush import *

scene.view_settings.view_transform = "Raw"
scene.view_settings.look = "None"
scene.cycles.use_denoising = False
scene.cycles.use_adaptive_sampling = False
scene.render.dither_intensity = 0


def normal_paint(material):
    nt = material.node_tree
    nodes = nt.nodes
    bs = nodes.get("Principled BSDF")
    glossy = 0.014
    if material == lens:
        glossy = 1.0
    elif material in (pupil, ring) or material.name.startswith("182B51"):
        glossy = 0.69
    elif material == sclera:
        glossy = 0.165
    elif bs and bs.inputs["Metallic"].default_value >= 0.44:
        glossy = 0.51
    elif material.name.startswith("16345B"):
        glossy = 0.91
    elif material == hide:
        glossy = 0.088
    nodes.clear()
    geometry = nodes.new("ShaderNodeNewGeometry")
    separate = nodes.new("ShaderNodeSeparateXYZ")
    combine = nodes.new("ShaderNodeCombineXYZ")
    direction = geometry.outputs["Normal"]
    if "sweep" in params:
        # The lens moves in an arc. Each frame needs its own camera-space
        # normal so the light remains in the same place on the screen.
        camera_normal = nodes.new("ShaderNodeVectorTransform")
        camera_normal.vector_type = "NORMAL"
        camera_normal.convert_from = "WORLD"
        camera_normal.convert_to = "CAMERA"
        nt.links.new(direction, camera_normal.inputs[0])
        direction = camera_normal.outputs[0]
    nt.links.new(direction, separate.inputs[0])
    for channel, component in enumerate(("X", "Y" if "sweep" in params else "Z")):
        scale = nodes.new("ShaderNodeMath")
        scale.operation = "MULTIPLY_ADD"
        scale.inputs[1].default_value = 0.5
        scale.inputs[2].default_value = 0.5
        nt.links.new(separate.outputs[component], scale.inputs[0])
        nt.links.new(scale.outputs[0], combine.inputs[channel])
    combine.inputs[2].default_value = glossy
    emit = nodes.new("ShaderNodeEmission")
    nt.links.new(combine.outputs[0], emit.inputs["Color"])
    nt.links.new(emit.outputs[0], nodes.new("ShaderNodeOutputMaterial").inputs[0])


for material in b.data.materials:
    if material.use_nodes and material.node_tree:
        normal_paint(material)

if "sweep" in params:
    scene.render.use_persistent_data = True
    scene.render.resolution_x = scene.render.resolution_y = 672
    for index in range(63):
        portrait_camera(radians((index - 31) * 1.25))
        render(f"sweep-{who}-{index:02}", 5)
elif "turn" in params:
    render(who + "-surface", 6)
else:
    render(who + "-normal" + ("-joy" if happy else ""), 5)
