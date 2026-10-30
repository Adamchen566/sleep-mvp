import bpy,math
from pathlib import Path
from mathutils import Vector
root=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
s=bpy.context.scene;s.render.engine='CYCLES';s.cycles.samples=24
s.render.resolution_x=1000;s.render.resolution_y=1000;s.render.resolution_percentage=100
s.render.film_transparent=True;s.world.color=(.08,.08,.08)
def sphere(name,loc,scale,color):
 bpy.ops.mesh.primitive_uv_sphere_add(segments=64,ring_count=32,location=loc);o=bpy.context.object;o.name=name;o.scale=(scale,)*3
 bpy.ops.object.shade_smooth();m=bpy.data.materials.new(name);m.diffuse_color=(*color,1);m.use_nodes=True
 p=m.node_tree.nodes.get('Principled BSDF');p.inputs['Base Color'].default_value=(*color,1);p.inputs['Metallic'].default_value=.18;p.inputs['Roughness'].default_value=.3;p.inputs['Coat Weight'].default_value=.35
 p.inputs['Emission Color'].default_value=(*color,1);p.inputs['Emission Strength'].default_value=.22;o.data.materials.append(m)
 for f,x,z in [(1,loc[0],loc[2]),(450,loc[0]+.1,loc[2]+.12),(900,loc[0],loc[2])]:
  o.location=(x,loc[1],z);o.keyframe_insert(data_path='location',frame=f)
sphere('雨声 · 冷蓝',(-1.05,0,.5),1.05,(.43,.65,.84))
sphere('偏好 · 薄荷',(1.05,.15,-.15),.88,(.40,.78,.66))
sphere('安静 · 淡紫',(-.4,-.15,-1.15),.65,(.66,.55,.79))
for loc,power,size in [((-3,-4,6),1100,5),((4,-1,2),600,4)]:
 bpy.ops.object.light_add(type='AREA',location=loc);o=bpy.context.object;o.data.energy=power;o.data.shape='DISK';o.data.size=size;o.rotation_euler=((Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler())
bpy.ops.object.camera_add(location=(0,-10,2));c=bpy.context.object;c.rotation_euler=(Vector((0,0,-.15))-c.location).to_track_quat('-Z','Y').to_euler();c.data.type='ORTHO';c.data.ortho_scale=5.4;s.camera=c
s.view_settings.view_transform='AgX';s.frame_end=900;s.render.fps=30
bpy.ops.wm.save_as_mainfile(filepath=str(root/'眠屿-光球场景.blend'))
s.render.image_settings.file_format='PNG';s.render.filepath=str(root/'assets/orbs.png');bpy.ops.render.render(write_still=True)
