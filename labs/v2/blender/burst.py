import bpy, math, sys
from mathutils import Vector
out = sys.argv[sys.argv.index('--')+1]
bpy.ops.wm.read_factory_settings(use_empty=True)
sc = bpy.context.scene
def mat(name, col, metal, rough):
    m = bpy.data.materials.new(name); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (*col, 1); b.inputs['Metallic'].default_value = metal; b.inputs['Roughness'].default_value = rough
    return m
chrome = mat('Chrome', (0.75,0.78,0.82), 1, 0.15); accent = mat('Accent', (0.12,0.78,0.94), 0.6, 0.25)
bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.62); core = bpy.context.object; core.name='Core'; core.data.materials.append(accent)
N=28; g=math.pi*(3-math.sqrt(5))
for i in range(N):
    y=1-(i/(N-1))*2; r=math.sqrt(1-y*y); th=g*i; d=Vector((math.cos(th)*r,math.sin(th)*r,y))
    L=0.9+((i*37)%11)/11*1.3
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.1, depth=L, location=d*(0.55+L/2))
    o=bpy.context.object; o.name=f'Shard_{i:02d}'; o.rotation_mode='QUATERNION'; o.rotation_quaternion=Vector((0,0,1)).rotation_difference(d)
    o.data.materials.append(accent if i%7==0 else chrome)
bpy.ops.mesh.primitive_torus_add(major_radius=2.35, minor_radius=0.02, rotation=(0.3,0,0)); bpy.context.object.data.materials.append(chrome)
bpy.ops.object.light_add(type='AREA', location=(4,-4,6)); bpy.context.object.data.energy=900; bpy.context.object.data.size=4
bpy.ops.object.camera_add(location=(0,-10,1.2), rotation=(math.radians(85),0,0)); sc.camera=bpy.context.object; sc.camera.data.lens=50
w=bpy.data.worlds.new('W'); sc.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs['Color'].default_value=(0.02,0.025,0.035,1)
sc.render.engine='CYCLES'; sc.cycles.device='CPU'; sc.cycles.samples=24; sc.cycles.use_denoising=True
sc.render.resolution_x=960; sc.render.resolution_y=600; sc.render.filepath=out+'/blender-burst-cycles.png'
bpy.ops.render.render(write_still=True)
bpy.ops.export_scene.gltf(filepath=out+'/burst.glb', export_format='GLB', use_selection=False, export_cameras=False, export_lights=False)
print('PARTS', len([o for o in bpy.data.objects if o.type=='MESH']))
