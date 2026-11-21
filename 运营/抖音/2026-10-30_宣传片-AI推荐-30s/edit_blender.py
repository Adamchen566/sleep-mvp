"""Build and render a fully relinkable Blender VSE edit."""
import bpy
from pathlib import Path
R=Path(__file__).resolve().parent
bpy.ops.object.select_all(action='SELECT');bpy.ops.object.delete(use_global=False)
s=bpy.context.scene;s.name='眠屿 · AI推荐 · 30秒概念宣传片';s.frame_start=1;s.frame_end=900;s.render.fps=30
s.render.resolution_x=1080;s.render.resolution_y=1920;s.render.resolution_percentage=100
ed=s.sequence_editor_create();seq=ed.strips
strip=seq.new_image('产品画面 · 900帧',str(R/'frames/0001.jpg'),channel=1,frame_start=1)
for i in range(2,901):strip.elements.append(f'{i:04d}.jpg')
strip.frame_final_duration=900
sound=seq.new_sound('中文旁白 + 原创氛围 + CC0雨声',str(R/'配音与声景.wav'),channel=2,frame_start=1)
sound.frame_final_duration=900
for name,frame in [('夜深了',1),('告诉眠屿今晚的你',151),('AI声景推荐',331),('推荐之后也听你的',571),('睡眠定时',676),('品牌收束',751)]:s.timeline_markers.new(name,frame=frame)
s.render.image_settings.file_format='FFMPEG';s.render.ffmpeg.format='MPEG4';s.render.ffmpeg.codec='H264';s.render.ffmpeg.constant_rate_factor='HIGH';s.render.ffmpeg.ffmpeg_preset='GOOD';s.render.ffmpeg.audio_codec='AAC';s.render.ffmpeg.audio_bitrate=192
s.render.filepath=str(R/'眠屿-AI推荐-30秒.mp4');s.render.use_sequencer=True
s.view_settings.view_transform='Standard';s.view_settings.look='None';s.view_settings.exposure=0;s.view_settings.gamma=1
for area in bpy.context.screen.areas:
 if area.type=='VIEW_3D':area.type='SEQUENCE_EDITOR'
bpy.ops.wm.save_as_mainfile(filepath=str(R/'眠屿-30秒剪辑.blend'),relative_remap=True)
# Make delivery paths portable within this folder.
bpy.ops.file.make_paths_relative();bpy.ops.wm.save_as_mainfile(filepath=str(R/'眠屿-30秒剪辑.blend'))
bpy.ops.render.render(animation=True)
