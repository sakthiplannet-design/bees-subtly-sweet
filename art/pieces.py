import bpy,math,random,sys,mathutils
from mathutils import Vector,noise
name=sys.argv[-1]; random.seed(name)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
S.render.engine='CYCLES'; S.cycles.samples=96; S.cycles.use_denoising=True; S.render.film_transparent=True
S.render.resolution_x=S.render.resolution_y=420; S.view_settings.view_transform='AgX'; S.view_settings.look='AgX - Medium High Contrast'
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(1,.93,.85,1); W.node_tree.nodes['Background'].inputs[1].default_value=.55
def light(loc,e,size,col=(1,.95,.88)):
    l=bpy.data.lights.new('l','AREA'); l.energy=e; l.size=size; l.color=col; o=bpy.data.objects.new('l',l); o.location=loc; o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(o)
light((-3,-3,5),420,2); light((4,-1,2),120,1,(1,.8,.65)); light((0,4,3),260,2.5)
c=bpy.data.cameras.new('c'); c.lens=85; co=bpy.data.objects.new('c',c); co.location=(0,-8,2.2); co.rotation_euler=(-co.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(co); S.camera=co
def mat(col,rough,sss=0,coat=0,bump=0,scale=8,col2=None):
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree; b=n.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.12
    if sss: b.inputs['Subsurface Weight'].default_value=sss; b.inputs['Subsurface Radius'].default_value=(.3,.15,.08); b.inputs['Subsurface Scale'].default_value=.3
    t=n.nodes.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=8; g=n.nodes.new('ShaderNodeTexCoord'); n.links.new(g.outputs['Object'],t.inputs['Vector'])
    if bump: u=n.nodes.new('ShaderNodeBump'); u.inputs['Strength'].default_value=bump; u.inputs['Distance'].default_value=.06; n.links.new(t.outputs['Fac'],u.inputs['Height']); n.links.new(u.outputs['Normal'],b.inputs['Normal'])
    if col2: r=n.nodes.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.38; r.color_ramp.elements[1].position=.62; r.color_ramp.elements[0].color=(*col2,1); r.color_ramp.elements[1].color=(*col,1); n.links.new(t.outputs['Fac'],r.inputs[0]); n.links.new(r.outputs[0],b.inputs['Base Color'])
    return m
def mod(o,t,**k):
    m=o.modifiers.new(t,t); [setattr(m,a,v) for a,v in k.items()]; return m
def smooth(o): [setattr(p,'use_smooth',True) for p in o.data.polygons]
def disp(o,amt,sc,seed=0):
    for v in o.data.vertices: v.co+=v.co.normalized()*noise.fractal(v.co*sc+Vector((seed,)*3),1,2,5)*amt
if name in('choc','white','milk'):   # broken squares of a bar
    col={'choc':(.035,.011,.005),'white':(.85,.66,.36),'milk':(.13,.045,.016)}[name]
    bpy.ops.mesh.primitive_cube_add(size=2); o=bpy.context.object; o.scale=(1,1,.34); bpy.ops.object.transform_apply(scale=True)
    bpy.ops.mesh.primitive_cube_add(size=1.3,location=(0,0,.36)); q=bpy.context.object; q.scale=(1,1,.3); bpy.ops.object.transform_apply(scale=True); mod(q,'BEVEL',width=.09,segments=5)
    mod(o,'BOOLEAN',operation='UNION',object=q,solver='EXACT')
    bpy.ops.mesh.primitive_cube_add(size=4,location=(2.45,1.4,0),rotation=(.25,.18,.62)); k=bpy.context.object; mod(k,'SUBSURF',levels=5,render_levels=5,subdivision_type='SIMPLE'); tx=bpy.data.textures.new('t','CLOUDS'); tx.noise_scale=.35; mod(k,'DISPLACE',texture=tx,strength=.32)
    mod(o,'BOOLEAN',operation='DIFFERENCE',object=k,solver='EXACT'); mod(o,'BEVEL',width=.035,segments=3,limit_method='ANGLE')
    for h in(q,k): h.hide_render=True; h.hide_viewport=False
    M=mat(col,.3,.15 if name!='choc' else .05,.35,.12,5); o.data.materials.append(M); k.data.materials.append(M); q.data.materials.append(M)
    bpy.ops.object.empty_add(); e=bpy.context.object
    for h in(o,q,k): h.parent=e
    e.rotation_euler=(.75,.35,.5); e.scale=(.95,)*3
elif name in('hazel','almond'):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=128,ring_count=64,radius=1.15); o=bpy.context.object
    for v in o.data.vertices:
        z=v.co.z/1.15
        if name=='hazel': v.co.x*=1+.02*math.sin(9*math.atan2(v.co.y,v.co.x)); v.co.z+=.28*max(0,z)**4*1.15
        else: k=(1-.42*max(0,z)-.08*z*z); v.co.x*=.72*k; v.co.y*=.42*k; v.co.z*=1.12
    disp(o,.03,2.2); smooth(o); mod(o,'SUBSURF',levels=1,render_levels=1)
    o.data.materials.append(mat((.33,.12,.035),.42,.1,.12,.35,3.2,(.17,.055,.016))); 
    n=o.data.materials[0].node_tree
    mp=n.nodes.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(5,5,.7); tc=[x for x in n.nodes if x.type=='TEX_COORD'][0]; tn=[x for x in n.nodes if x.type=='TEX_NOISE'][0]; n.links.new(tc.outputs['Object'],mp.inputs[0]); n.links.new(mp.outputs[0],tn.inputs['Vector'])
    o.rotation_euler=(.5,.7,.3)
elif name=='berry':
    bpy.ops.mesh.primitive_uv_sphere_add(segments=160,ring_count=96,radius=1.15); o=bpy.context.object
    for v in o.data.vertices:
        r=math.hypot(v.co.x,v.co.y); a=math.atan2(v.co.y,v.co.x); v.co.z*=.88
        if v.co.z>0:
            ring=math.exp(-((r-.4)/.09)**2); v.co.z+=ring*(.13+.13*abs(math.cos(2.5*a)))-.22*math.exp(-(r/.33)**4)
    disp(o,.02,1.5); smooth(o); o.data.materials.append(mat((.055,.075,.2),.5,.12,.08,.1,4,(.012,.012,.055))); o.rotation_euler=(.85,-.35,0)
elif name=='biscuit':
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=220,y_subdivisions=220,size=2.4); o=bpy.context.object
    import bmesh
    b=bmesh.new(); b.from_mesh(o.data)
    kill=[v for v in b.verts if v.co.x+v.co.y*.55+.28*noise.fractal(v.co*1.6,1,2,5)>.75 or abs(v.co.x)>1.12+.05*math.cos(v.co.y*16) or abs(v.co.y)>1.12+.05*math.cos(v.co.x*16)]
    bmesh.ops.delete(b,geom=kill,context='VERTS'); b.to_mesh(o.data)
    for v in o.data.vertices: g=min(abs((v.co.x+v.co.y)*2.2%1-.5),abs((v.co.x-v.co.y)*2.2%1-.5)); v.co.z=.06*min(1,g*6)+noise.fractal(v.co*7,1,2,6)*.018
    mod(o,'SOLIDIFY',thickness=.3,offset=-1); mod(o,'BEVEL',width=.03,segments=2,limit_method='ANGLE'); o.data.materials.append(mat((.42,.17,.045),.75,.08,0,.9,22,(.27,.09,.02))); o.rotation_euler=(.95,.3,.45); smooth(o)
elif name=='shard':
    bpy.ops.mesh.primitive_grid_add(x_subdivisions=160,y_subdivisions=60,size=2); o=bpy.context.object
    for v in o.data.vertices:
        x,y=v.co.x,v.co.y; t=x*3.6; r=.32+.075*t+.02*noise.noise(Vector((x*3,y*3,0))); w=(1-.25*abs(x))*(.95+.12*noise.noise(Vector((x*6,0,3)))); v.co=(r*math.cos(t),y*w,r*math.sin(t))
    mod(o,'SOLIDIFY',thickness=.05); smooth(o); o.data.materials.append(mat((.05,.016,.007),.33,.05,.3,.25,14)); o.rotation_euler=(.35,.2,1.0); o.scale=(1.6,1.25,1.6)
S.render.image_settings.file_format='PNG'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=f'/tmp/ref/p-{name}.png'; bpy.ops.render.render(write_still=True)
