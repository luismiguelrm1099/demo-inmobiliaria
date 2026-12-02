"""Build the editable Horizonte pilot from the sourced Poly Haven assets."""
import argparse
import math
import sys
from pathlib import Path

import bpy
from mathutils import Vector, Matrix

parser = argparse.ArgumentParser()
parser.add_argument("--assets", type=Path, required=True)
parser.add_argument("--output", type=Path, required=True)
parser.add_argument("--draft", action="store_true")
parser.add_argument("--samples", type=int, default=64)
parser.add_argument("--resolution", type=int, default=100)
parser.add_argument("--renders-only", action="store_true")
parser.add_argument("--export-only", action="store_true")
parser.add_argument("--panoramas", action="store_true")
parser.add_argument("--mirador", action="store_true")
parser.add_argument("--panorama-width", type=int, default=1440)
parser.add_argument("--panorama-start", type=int, default=0)
parser.add_argument("--panorama-limit", type=int)
parser.add_argument("--exterior", type=Path, required=True)
parser.add_argument("--shots", nargs="+", default=["sala", "cocina", "terraza", "maqueta"])
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
assets = args.assets.resolve()
out = args.output.resolve()
out.mkdir(parents=True, exist_ok=True)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.unit_settings.system = "METRIC"
scene.render.engine = "CYCLES"
scene.render.threads_mode = "FIXED"
scene.render.threads = 2
scene.cycles.samples = 18 if args.draft else args.samples
scene.cycles.use_denoising = False
scene.cycles.adaptive_threshold = .05 if args.draft or args.samples <= 48 else .025
scene.cycles.max_bounces = 8
scene.cycles.diffuse_bounces = 3
scene.cycles.glossy_bounces = 3
scene.render.image_settings.file_format = "JPEG" if args.draft else "PNG"
scene.render.image_settings.quality = 95
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.view_settings.exposure = .45

def collection(name):
    value = bpy.data.collections.new(name)
    scene.collection.children.link(value)
    return value

architecture = collection("Arquitectura")
furniture = collection("Mobiliario")
ceiling = collection("Plafón · oculto en maqueta")
windows = collection("Cristal")
lights = collection("Iluminación")
cameras = collection("Cámaras")
studio = collection("Fondo de maqueta")

def place(obj, coll):
    for parent in list(obj.users_collection):
        parent.objects.unlink(obj)
    coll.objects.link(obj)
    return obj

def base_material(name, color, roughness=.5, metal=0):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get("Principled BSDF")
    shader.inputs["Base Color"].default_value = (*color, 1)
    shader.inputs["Roughness"].default_value = roughness
    shader.inputs["Metallic"].default_value = metal
    return mat, shader

def material(name, color, roughness=.5, metal=0):
    return base_material(name, color, roughness, metal)[0]

def texture(name, slug, strength=.38, diffuse="Diffuse"):
    mat, shader = base_material(name, (.7, .6, .48))
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    for file, socket in [("Diffuse", "Base Color"), ("Rough", "Roughness"), ("nor_gl", "Normal")]:
        image = bpy.data.images.load(str(assets / slug / f"{diffuse if file == 'Diffuse' else file}.jpg"), check_existing=True)
        tex = nodes.new("ShaderNodeTexImage")
        tex.image = image
        if file != "Diffuse":
            image.colorspace_settings.name = "Non-Color"
        if file == "nor_gl":
            normal = nodes.new("ShaderNodeNormalMap")
            normal.inputs["Strength"].default_value = strength
            links.new(tex.outputs["Color"], normal.inputs["Color"])
            links.new(normal.outputs[0], shader.inputs[socket])
        else:
            links.new(tex.outputs["Color"], shader.inputs[socket])
    return mat

oak = texture("Roble ahumado · veta", "wood_table_001", .16)
floor_mat = texture("Piso · madera natural", "wood_floor", .23)
plaster = texture("Estuco mineral", "clay_plaster", .18)
rug = texture("Alfombra de lino", "rough_linen", .4, diffuse="rug")
sofa_fabric = texture("Tapicería de lino crudo", "rough_linen", .28, diffuse="linen")
ivory = material("Laca marfil", (.69, .62, .51), .43)
linen = material("Lino natural", (.8, .71, .57), .86)
stone = material("Caliza satinada", (.65, .58, .47), .43)
dark = material("Aluminio bronce oscuro", (.052, .043, .028), .38, .69)
black = material("Vidrio ahumado", (.021, .022, .02), .18, .23)
steel = material("Metal pulido", (.46, .39, .28), .28, .83)
tile = material("Terraza · travertino", (.46, .43, .375), .65)
olive = material("Algodón verde oliva", (.17, .22, .105), .78)
paper = material("Papel cálido", (.78, .63, .48), .86)
art_black = material("Pigmento café", (.09, .051, .033), .85)
opalescent, opal_shader = base_material("Vidrio opal · luminaria", (.94, .83, .67), .3)
opal_shader.inputs["Emission Color"].default_value = (1, .69, .37, 1)
opal_shader.inputs["Emission Strength"].default_value = 1.6
glass, glass_shader = base_material("Cristal extra claro", (.91, .97, .98), .13)
glass_shader.inputs["Transmission Weight"].default_value = .38
glass_shader.inputs["IOR"].default_value = 1.45
glass_shader.inputs["Alpha"].default_value = .10
glass.surface_render_method = "DITHERED"

def finish(obj, mat, bevel=0, coll=architecture, uv_scale=0):
    place(obj, coll)
    obj.data.materials.append(mat)
    if uv_scale:
        layer = obj.data.uv_layers.active
        if layer is None:
            layer = obj.data.uv_layers.new()
        for poly in obj.data.polygons:
            axes = [axis for axis in range(3) if axis != max(range(3), key=lambda a: abs(poly.normal[a]))]
            for loop_id in poly.loop_indices:
                loc = obj.data.vertices[obj.data.loops[loop_id].vertex_index].co + obj.location
                layer.data[loop_id].uv = [loc[axis] / uv_scale for axis in axes]
    if bevel:
        for face in obj.data.polygons:
            face.use_smooth = True
        mod = obj.modifiers.new("Cantos redondeados", "BEVEL")
        mod.width = bevel
        mod.segments = 5 if obj.name.startswith("Sofá") else 3
        mod.harden_normals = True
        mod.limit_method = "ANGLE"
        normals = obj.modifiers.new("Normales ponderadas", "WEIGHTED_NORMAL")
        normals.keep_sharp = True
    return obj

def box(name, point, size, mat, bevel=.012, coll=architecture, uv=0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=point)
    obj = bpy.context.object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    return finish(obj, mat, bevel, coll, uv)

def cylinder(name, point, radius, depth, mat, coll=furniture, bevel=.01):
    bpy.ops.mesh.primitive_cylinder_add(vertices=48, radius=radius, depth=depth, location=point)
    obj = bpy.context.object
    obj.name = name
    for face in obj.data.polygons:
        face.use_smooth = len(face.vertices) == 4
    return finish(obj, mat, bevel, coll)

def beam(name, start, end, width, depth, mat, coll=architecture):
    a, b = Vector(start), Vector(end)
    obj = box(name, (a + b) / 2, (width, depth, (b-a).length), mat, min(width, depth, .04) * .17, coll)
    obj.rotation_euler = (b-a).to_track_quat("Z", "Y").to_euler()
    return obj

def solid_polygon(name, points, low, high, mat, uv_scale=1):
    count = len(points)
    verts = [(x,y,z) for z in (low, high) for x,y in points]
    faces = [tuple(reversed(range(count))), tuple(range(count, count*2))]
    faces += [(i,(i+1)%count,(i+1)%count+count,i+count) for i in range(count)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    architecture.objects.link(obj)
    finish(obj, mat, .025, uv_scale=uv_scale)
    return obj

# Pilot shell measures about 6.2 × 10.8 m. +Y faces the kitchen, -Y the main terrace.
left, right, front, rear, height = -.85, 5.3, -5.6, 5.2, 2.77
width, depth = right-left, rear-front
cx, cy = (left+right)/2, (rear+front)/2
box("Losa interior", (cx, cy, -.14), (width, depth, .28), floor_mat, .015, uv=2.55)

box("Muro cocina · estuco", (cx, rear+.09, height/2), (width+.18, .18, height), plaster, uv=2)
box("Plafón", (cx, cy, height+.07), (width+.18, depth+.18, .14), ivory, .015, ceiling)
box("Zoclo oeste", (left+.015, cy, .052), (.03, depth, .103), ivory)
box("Zoclo cocina", (cx, rear-.015, .052), (width, .03, .103), ivory)
box("Mocheta de esquina", (right-.12, front+.13, height/2), (.29, .3, height), plaster, uv=2)
box("Mocheta TV", (right-.08, -3.2, height/2), (.27, 1.63, height), plaster, uv=2)

def glazing(axis, fixed, start, end, spans):
    for z in (.032, 2.68):
        a,b = (start,fixed,z),(end,fixed,z)
        if axis == "y": a,b = (fixed,start,z),(fixed,end,z)
        beam("Marco horizontal", a,b,.067,.079,dark)
    for i in range(spans+1):
        offset = start+(end-start)*i/spans
        x,y = (offset,fixed) if axis=="x" else (fixed,offset)
        box("Montante de aluminio", (x,y,1.35), (.062,.069,2.7),dark,.006)
        if i == spans:
            continue
        pane = (end-start)/spans-.055
        offset += (end-start)/spans/2
        x,y = (offset,fixed+.006) if axis=="x" else (fixed+.006,offset)
        size = (pane,.008,2.59) if axis=="x" else (.008,pane,2.59)
        box("Cristal corredizo", (x,y,1.35), size, glass, 0, windows)
glazing("x", front, left, right-.23, 4)
if args.mirador:
    box("Muro este",(right+.09,cy,height/2),(.18,depth,height),plaster,uv=1.5)
else:
    glazing("y", right, front+.24, -4.02, 1)
    glazing("y", right, -2.39, rear, 5)

# Curved slab and railing wrap the south and east facades.
round_center = Vector((5.5, -5.95))
arc = [tuple(round_center + Vector((math.cos(a), math.sin(a))) * 1.46) for a in
       [math.radians(-90+i*90/10) for i in range(11)]]
outline = [(left,-7.41), *arc, (6.96, rear), (right,rear), (right,front), (left,front)]
edge = [(left,front),(left,-7.41), *arc, (6.96,rear),(right,rear)]
if args.mirador:
    outline=[(left,-7.41),(right,-7.41),(right,front),(left,front)]
    edge=[(left,front),(left,-7.41),(right,-7.41),(right,front)]
solid_polygon("Balcón lineal" if args.mirador else "Terraza envolvente", outline, -.287, -.018, tile, 1.2)
for index,(a,b) in enumerate(zip(edge,edge[1:])):
    distance = (Vector(b)-Vector(a)).length
    pieces = max(1, math.ceil(distance/1.22))
    for i in range(pieces):
        p = Vector(a).lerp(Vector(b), i/pieces)
        q = Vector(a).lerp(Vector(b), (i+1)/pieces)
        if i == 0 or distance > 1:
            box("Poste del barandal", (*p,.47), (.04,.04,.97),dark,.006)
        beam("Pasamanos", (*p,.98), (*q,.98), .041,.058,dark)
        midpoint=(p+q)/2
        panel=box("Paño de cristal",(*midpoint,.483),((q-p).length-.019,.014,.87),glass,.002,windows)
        panel.rotation_euler.z=math.atan2(q.y-p.y,q.x-p.x)

# Built-in cabinetry with shadow gaps, brushed metal fixtures, and stone worktops.
for i in range(6):
    x = .29 + i*.747
    box("Frente bajo de roble", (x,4.62,.48), (.724,.68,.84),oak,.012,uv=1.8)
    box("Puerta inferior", (x,4.262,.47), (.712,.025,.75),oak,.008,uv=1.8)
    box("Frente alto lacado", (x,4.86,2.29), (.724,.53,.74),ivory,.009)
box("Cubierta de cocina", (2.15,4.61,.936), (4.49,.81,.059),stone,.021)
box("Salpicadero de caliza", (2.15,5.135,1.389), (4.49,.055,.85),stone,.008)
box("Columna de hornos", (-.55,4.90,1.36), (.56,.55,2.68),oak,.014,uv=1.8)
for z in (1.08,1.61):
    box("Puerta de horno", (-.55,4.601,z), (.485,.042,.436),black,.015)
    box("Tirador de horno", (-.55,4.561,z+.144), (.40,.038,.033),steel,.007)
if not args.mirador:
    box("Base de la isla", (2.18,2.86,.46), (2.5,.93,.91),oak,.025,uv=1.65)
    box("Cubierta de isla", (2.18,2.82,.934), (2.66,1.06,.073),stone,.022)
    box("Costado de caliza", (3.475,2.82,.47), (.073,1.06,.94),stone,.014)
    box("Placa de inducción", (2.42,2.95,.975), (.68,.45,.012),black,.018)
    for dx in (-.16,.16):
        for dy in (-.106,.106):
            cylinder("Zona de cocción", (2.42+dx,2.95+dy,.982), .085,.001,dark,architecture,0)
box("Cubeta del fregadero", (2.89,4.63,.967), (.52,.37,.009),black,.035)
beam("Grifo vertical", (2.92,4.87,.967),(2.92,4.87,1.24),.034,.034,steel)
beam("Grifo horizontal", (2.92,4.87,1.24),(2.92,4.69,1.24),.025,.025,steel)
box("Difusor bajo mueble", (2.0,4.63,1.911), (4.61,.03,.012),opalescent,.001)

def loaded_asset(slug):
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(assets/slug/f"{slug}.gltf"))
    imported = set(bpy.data.objects) - before
    bpy.context.view_layer.update()
    meshes = [obj for obj in imported if obj.type=="MESH"]
    points = [obj.matrix_world @ Vector(corner) for obj in meshes for corner in obj.bound_box]
    low = Vector(tuple(min(v[i] for v in points) for i in range(3)))
    high = Vector(tuple(max(v[i] for v in points) for i in range(3)))
    origin = Vector(((low.x+high.x)/2,(low.y+high.y)/2,low.z))
    templates = []
    for obj in meshes:
        copy = obj.data.copy()
        copy.transform(Matrix.Translation(-origin) @ obj.matrix_world)
        templates.append(copy)
    for obj in imported:
        bpy.data.objects.remove(obj, do_unlink=True)
    return templates, high-low

library = {}
def prop(slug, x, y, z=0, degrees=0, tall=None, widest=None):
    if slug not in library:
        library[slug] = loaded_asset(slug)
    meshes, size = library[slug]
    scale = widest/max(size.x,size.y) if widest else tall/size.z
    for i, mesh in enumerate(meshes):
        obj = bpy.data.objects.new(f"{slug} · {i+1}", mesh)
        furniture.objects.link(obj)
        obj.location = (x,y,z)
        obj.rotation_euler.z = math.radians(degrees)
        obj.scale = (scale,)*3
    return size * scale

# Place detailed upholstery, art, ceramics and greenery at their physical elevations.
box("Alfombra", (2.46,-3.18,.012), (3.34,3.66,.025),rug,.011,furniture,1.18)
# Upholstery has separate seam lines, cushions and feet for readable close views.
box("Sofá · zócalo", (.68,-3.14,.12), (.94,2.81,.16),oak,.044,furniture,1.35)
box("Sofá · tapizado base", (.71,-3.14,.29), (1.01,2.96,.29),sofa_fabric,.095,furniture,.62)
box("Sofá · respaldo tapizado", (.25,-3.14,.59), (.29,2.96,.68),sofa_fabric,.11,furniture,.63)
for y in (-4.54,-1.74):
    box("Sofá · brazo", (.75,y,.49), (.98,.20,.45),sofa_fabric,.091,furniture,.62)
for y in (-4.00,-3.14,-2.28):
    box("Sofá · cojín de asiento", (.78,y,.46), (.81,.83,.19),sofa_fabric,.08,furniture,.58)
    cushion=box("Sofá · cojín de respaldo", (.49,y,.72), (.23,.84,.43),sofa_fabric,.106,furniture,.58)
    cushion.rotation_euler.y=math.radians(-9)
for y, angle, mat in [(-4.06,-.31,olive),(-2.27,.24,linen)]:
    bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=24,location=(.65,y,.75))
    pillow=bpy.context.object
    pillow.name="Sofá · almohadón"
    pillow.scale=(.115,.202,.189)
    pillow.rotation_euler.x=angle
    for face in pillow.data.polygons: face.use_smooth=True
    finish(pillow,mat,0,furniture)
prop("mid_century_lounge_chair", 3.43,-4.3,.025,-38,tall=.83)
prop("small_wooden_table_01", 2.46,-3.04,.025,8,tall=.43)
prop("ceramic_vase_01", 2.42,-3.02,.455,tall=.146)
box("Libro de arte", (2.53,-3.12,.46), (.16,.11,.018),paper,.003,furniture)
prop("potted_plant_01", 4.76,-1.94,tall=1.5)
box("Consola de sala", (4.89,-3.16,.367), (.37,1.53,.34),oak,.028,furniture,1.3)
box("Panel de televisión", (5.12,-3.20,1.21), (.055,1.21,.69),black,.034,furniture)
box("Bastidor de obra", (left+.033,-3,1.63), (.066,1.14,1.07),oak,.02,furniture)
box("Lienzo", (left+.069,-3,1.63), (.015,1.07,.994),paper,.003,furniture)
for y,z,w,h,angle,mat in [(-3.17,1.78,.5,.27,.27,olive),(-2.86,1.44,.36,.31,-.37,art_black),(-3.05,1.55,.6,.08,.16,stone)]:
    obj=box("Grafismo abstracto", (left+.079,y,z), (.008,w,h),mat,.003,furniture)
    obj.rotation_euler.x=angle
cylinder("Pie mesa ovalada", (2.21,.30,.359), .176,.718,oak)
table = cylinder("Mesa de comedor ovalada", (2.21,.30,.745), .91,.065,oak)
table.scale.y=.57
for x in [1.72,2.72]:
    for y,direction in [(-.49,180),(1.09,0)]:
        prop("dining_chair_02",x,y,0,direction,tall=.82)
prop("ceramic_vase_01",2.06,.39,.778,tall=.225)
prop("potted_plant_02",2.48,.24,.778,tall=.19)
if not args.mirador:
    for x in [1.39,2.19,2.99]:
        prop("bar_chair_round_01",x,2.06,0,0,tall=.70)
    prop("ceramic_vase_01",1.35,3.03,.972,tall=.195)
prop("potted_plant_02",3.88,4.59,.971,tall=.232)
prop("outdoor_table_chair_set_01",2.35,-6.53,-.018,90,widest=1.71)
prop("potted_plant_01",.03,-6.86,-.018,tall=1.22)
if not args.mirador:
    prop("potted_plant_01",6.31,3.88,-.018,45,tall=1.27)
    prop("potted_plant_02",6.42,-4.37,-.018,28,tall=.84)

def area(name, point, target, energy, color, size, depth=None):
    data=bpy.data.lights.new(name,"AREA")
    data.energy=energy
    data.color=color
    data.shape="RECTANGLE" if depth else "DISK"
    data.size=size
    if depth: data.size_y=depth
    obj=bpy.data.objects.new(name,data)
    lights.objects.link(obj)
    obj.location=point
    obj.visible_glossy=False
    obj.rotation_euler=(Vector(target)-obj.location).to_track_quat("-Z","Y").to_euler()
    return obj

for y in (3.67,1.64,-.82,-2.57,-4.35):
    for x in (.42,4.37):
        cylinder("Aro empotrado", (x,y,2.765),.044,.011,steel,ceiling,.001)
        cylinder("Difusor empotrado", (x,y,2.758),.033,.005,opalescent,ceiling,.001)
        area("Luz empotrada", (x,y,2.735),(x,y,0),28,(1,.84,.65),.12)
for x in (1.75,2.67):
    beam("Cable colgante", (x,.29,2.76),(x,.29,1.94),.014,.014,dark,ceiling)
    cylinder("Campana de vidrio opal", (x,.29,1.89),.131,.118,opalescent,ceiling,.018)
    area("Colgante de comedor", (x,.29,1.82),(x,.29,.72),23,(1,.72,.48),.16)
area("Luz bajo armario",(2.0,4.72,1.891),(2,4.57,.89),51,(1,.72,.49),3.8,.09)
area("Luz suave de terraza",(2.5,-8.15,4.2),(2.1,-1.2,.9),490,(.83,.9,1),5.6,4.0)
area("Luz suave lateral",(8.2,.2,3.6),(2.0,.5,.8),465,(1,.88,.70),6.0,3.6)

# The private wing joins the social space by an open passage and a central corridor.
west, corridor_wall = -5.98, -2.12
box("Losa privada", ((west+left)/2,cy,-.14), (left-west,depth,.28), floor_mat,.015,uv=2.55)
box("Plafón ala privada", ((west+left)/2,cy,height+.07), (left-west,depth+.18,.14), ivory,.015,ceiling)
# The hall entrance is a closed door in a real opening in the north wall.
entry_x, entry_width, entry_height = -1.485, 1.04, 2.16
entry_left, entry_right = entry_x-entry_width/2, entry_x+entry_width/2
for x0, x1 in ((west,entry_left),(entry_right,left)):
    box("Muro de acceso", ((x0+x1)/2,rear+.09,height/2), (x1-x0,.18,height), plaster,uv=1.5)
box("Dintel de entrada", (entry_x,rear+.09,(entry_height+height)/2), (entry_width,.18,height-entry_height), plaster,uv=1.5)
for x in (entry_left+.031,entry_right-.031):
    box("Jamba de entrada", (x,rear+.059,entry_height/2), (.062,.225,entry_height), oak,.007,uv=1.7)
box("Marco superior de entrada", (entry_x,rear+.059,entry_height-.033), (entry_width,.225,.066), oak,.007,uv=1.7)
box("Puerta principal", (entry_x,rear+.065,1.051), (.90,.065,2.084), oak,.011,uv=1.3)
box("Cerradura de entrada", (entry_x+.34,rear+.021,1.035), (.043,.027,.19), dark,.007)
box("Manija de entrada", (entry_x+.276,rear-.018,1.06), (.15,.079,.027), steel,.008)
box("Umbral de entrada", (entry_x,rear+.025,.012), (entry_width,.21,.024), stone,.004)
box("Muro sur privado", ((west+left)/2,front-.09,height/2), (left-west,.18,height), plaster,uv=1.5)

def partition(name, x1, y1, x2, y2, z0=0, z1=2.77, surface=plaster):
    length=math.hypot(x2-x1,y2-y1)
    if length<.005:
        return
    panel=box(name, ((x1+x2)/2,(y1+y2)/2,(z0+z1)/2), (length,.103,z1-z0),surface,.006,uv=1.35)
    panel.rotation_euler.z=math.atan2(y2-y1,x2-x1)
    if z0==0:
        skirt=box("Zoclo privado", ((x1+x2)/2,(y1+y2)/2,.045), (length,.12,.09),ivory,.004)
        skirt.rotation_euler.z=panel.rotation_euler.z

def doorway(label, x, a, b, lo, hi):
    partition("Muro " + label,x,lo,x,a)
    partition("Muro " + label,x,b,x,hi)
    partition("Dintel " + label,x,a,x,b,2.12,height)
    for y in (a,b):
        box("Jamba " + label,(x,y,1.06),(.137,.058,2.12),oak,.006,uv=1)
    box("Cabezal " + label,(x,(a+b)/2,2.13),(.137,b-a+.06,.066),oak,.005,uv=1)

doorway("acceso zona social",left,.83,2.06,front,rear)

ceramic=material("Porcelana sanitaria",(.87,.88,.86),.25)
bath_stone=material("Porcelánico mate marfil",(.56,.53,.47),.58)
mirror=material("Espejo",(.81,.83,.83),.09,.89)
sheets=material("Sábanas de algodón perla",(.83,.8,.73),.83)

bedroom_bands=[(front,-.2),(-.2,rear)] if args.mirador else [(front,-2.03),(-2.03,1.55),(1.55,rear)]
for i, (y0,y1) in enumerate(bedroom_bands,start=1):
    doorway(f"recámara {i}",corridor_wall,y0+.22,y0+1.17,y0,y1)
    if i != 1:
        partition(f"División recámara {i}",west,y0,corridor_wall,y0)
    wx=west
    partition("Antepecho",wx,y0,wx,y1,0,.6)
    partition("Muro sobre ventana",wx,y0,wx,y1,2.4,height)
    for yy in (y0+.04,y1-.04,(y0+y1)/2):
        box("Montante recámara",(wx,yy,1.5),(.075,.06,1.8),dark,.005)
    for zz in (.64,2.35):
        box("Marco ventana recámara",(wx,(y0+y1)/2,zz),(.075,y1-y0,.07),dark,.003)
    box("Cristal recámara",(wx,(y0+y1)/2,1.5),(.009,y1-y0-.12,1.68),glass,0,windows)

    # Bed placement faces the entrance, with an accessible aisle to the shower room.
    bed_x=west+1.13
    bed_y=y0+1.39
    duvet=[linen,olive,paper][i-1]
    box("Base de cama", (bed_x,bed_y,.17),(1.96,1.58,.32),oak,.07,furniture,1)
    box("Colchón",(bed_x,bed_y,.385),(1.98,1.57,.22),sheets,.094,furniture)
    box("Colcha de lino",(bed_x+.27,bed_y,.49),(1.4,1.61,.106),sofa_fabric,.047,furniture,.66)
    box("Manta de cama",(bed_x+.51,bed_y,.558),(.55,1.63,.042),duvet,.019,furniture)
    box("Cabecera tapizada",(bed_x-1.02,bed_y,.58),(.13,1.65,1.09),sofa_fabric,.06,furniture,.62)
    for dy in (-.36,.36):
        box("Almohada",(bed_x-.683,bed_y+dy,.558),(.49,.58,.154),sheets,.069,furniture)
    bedside_y=bed_y-.99
    box("Buró", (bed_x-.79,bedside_y,.275),(.39,.35,.52),oak,.022,furniture,1)
    cylinder("Lámpara de buró",(bed_x-.79,bedside_y,.672),.12,.145,opalescent,furniture,.015)
    box("Armario",(-3.65,y0+.22,1.08),(.91,.35,2.16),ivory,.021)

    bx=corridor_wall-1.52
    bath_y=y1-1.95 if args.mirador else y0+1.63
    partition(f"Muro baño {i}",bx,bath_y,corridor_wall,bath_y)
    doorway(f"baño {i}",bx,y1-1.04,y1-.14,bath_y,y1)
    for yy in [bath_y+.22,bath_y+.69,bath_y+1.16,bath_y+1.63]:
        if yy+.23<y1:
            for xx in [bx+.255,bx+.76,bx+1.265]:
                box("Loseta baño",(xx,yy,.013),(.5,.46,.022),bath_stone,.003)
    x_mid=(bx+corridor_wall)/2
    box("Plato de ducha",(x_mid,bath_y+.364,.024),(1.45,.70,.048),stone,.013)
    box("Hoja de ducha",(bx+1.10,bath_y+.73,1.06),(.67,.013,2.02),glass,0,windows)
    beam("Ducha de pared",(corridor_wall-.064,bath_y+.22,1.03),(corridor_wall-.064,bath_y+.22,2.1),.025,.025,steel)
    beam("Brazo de ducha",(corridor_wall-.064,bath_y+.22,2.10),(corridor_wall-.33,bath_y+.22,2.10),.027,.027,steel)
    cylinder("Cabezal de ducha",(corridor_wall-.34,bath_y+.22,2.075),.095,.025,steel)
    box("Mueble de lavabo",(corridor_wall-.25,y1-.35,.716),(.47,.55,.32),oak,.022,furniture,.85)
    box("Lavabo cerámico",(corridor_wall-.25,y1-.35,.898),(.48,.55,.047),ceramic,.017)
    beam("Grifo lavabo",(corridor_wall-.10,y1-.37,.92),(corridor_wall-.10,y1-.37,1.041),.025,.025,steel)
    box("Espejo baño",(corridor_wall-.058,y1-.36,1.42),(.018,.60,.77),mirror,.009)
    box("Luz sobre espejo",(corridor_wall-.08,y1-.36,1.855),(.036,.55,.04),opalescent,.008)
    toilet_y=bath_y+1.13
    box("Cisterna",(corridor_wall-.17,toilet_y,.56),(.18,.37,.35),ceramic,.065)
    seat=cylinder("Inodoro",(corridor_wall-.43,toilet_y,.33),.18,.34,ceramic,furniture,.043)
    seat.scale.x=1.45
    cover=cylinder("Tapa inodoro",(corridor_wall-.43,toilet_y,.504),.185,.043,ceramic,furniture,.017)
    cover.scale.x=1.39
    area(f"Luz recámara {i}",(bed_x,y0+1.55,2.67),(bed_x,y0+1.55,.39),85,(1,.83,.65),.53)
    area(f"Luz baño {i}",(x_mid,bath_y+1,2.66),(x_mid,bath_y+1,.65),59,(1,.91,.78),.42)

for y in (-4.28,-1.4,1.52,4.28):
    area("Luz pasillo",(-1.46,y,2.68),(-1.46,y,0),44,(1,.84,.68),.31)

world=bpy.data.worlds.new("Entorno exterior urbano")
world.use_nodes=True
scene.world=world
nodes,links=world.node_tree.nodes,world.node_tree.links
background=nodes.get("Background")
env=nodes.new("ShaderNodeTexEnvironment")
env.image=bpy.data.images.load(str(assets/"homecoming_center_rooftop.hdr"))
mapping=nodes.new("ShaderNodeMapping")
mapping.inputs["Rotation"].default_value[2]=math.radians(122)
coord=nodes.new("ShaderNodeTexCoord")
links.new(coord.outputs["Generated"],mapping.inputs["Vector"])
links.new(mapping.outputs["Vector"],env.inputs["Vector"])
links.new(env.outputs["Color"],background.inputs["Color"])
background.inputs["Strength"].default_value=.48
visible_env=nodes.new("ShaderNodeTexEnvironment")
visible_env.image=bpy.data.images.load(str(args.exterior.resolve()))
visible_bg=nodes.new("ShaderNodeBackground")
links.new(visible_env.outputs["Color"],visible_bg.inputs["Color"])
visible_bg.inputs["Strength"].default_value=.82
ray=nodes.new("ShaderNodeLightPath")
visible=nodes.new("ShaderNodeMath")
visible.operation="MAXIMUM"
links.new(ray.outputs["Is Camera Ray"],visible.inputs[0])
links.new(ray.outputs["Is Transmission Ray"],visible.inputs[1])
world_mix=nodes.new("ShaderNodeMixShader")
links.new(visible.outputs[0],world_mix.inputs[0])
links.new(background.outputs[0],world_mix.inputs[1])
links.new(visible_bg.outputs[0],world_mix.inputs[2])
links.new(world_mix.outputs[0],nodes.get("World Output").inputs["Surface"])

studio_ground=box("Fondo cálido de estudio", (2,-.8,-.36),(200,200,.06),
                  material("Fondo arena",(.43,.37,.29),.65),0,studio)
studio_ground.hide_render=True

def camera(name,xyz,target,lens,shift=0):
    data=bpy.data.cameras.new(name)
    obj=bpy.data.objects.new(name,data)
    cameras.objects.link(obj)
    obj.location=xyz
    vec=Vector(target)-obj.location
    # Horizontal optical axis with lens shift keeps walls vertical.
    direction=Vector((vec.x,vec.y,0)) if shift else vec
    obj.rotation_euler=direction.to_track_quat("-Z","Y").to_euler()
    data.lens=lens
    data.shift_y=shift
    return obj

cam_sala=camera("Sala hacia terraza", (4.79,.03,1.49),(1.94,-5.5,1.49),24,-.057)
cam_cocina=camera("Comedor e isla", (.1,-2.21,1.54),(2.55,4.37,1.54),28,-.043)
cam_terraza=camera("Terraza hacia sala", (.10,-7.04,1.52),(5.61,-5.68,1.52),22,-.05)
cam_plan=camera("Maqueta cenital", (15.8,-16.9,21.5),(.15,-.7,.35),52)
cam_plan.data.type="ORTHO"
cam_plan.data.ortho_scale=22

# Cameras have no pitch or roll. For panorama hotspots, azimuth increases clockwise from +Y.
pano_points={
    "sala":((2.60,-2.15,1.57),158),
    "cocina":((2.80,1.63,1.58),0),
    "terraza":((3.72,-6.48,1.61),-84),
    "pasillo":((-1.45,1.67,1.57),0),
    "recamara-1":((-3.05,-4.93,1.57),-105),
    "bano-1":((-3.07,-2.70,1.57),102),
    "recamara-2":((-3.04,-1.40,1.57),-105),
    "bano-2":((-3.07,.90,1.57),102),
    "recamara-3":((-3.04,2.20,1.57),-105),
    "bano-3":((-3.07,4.55,1.57),102),
}
if args.mirador:
    pano_points={
        "sala":((2.60,-2.15,1.57),158),
        "cocina":((2.80,1.63,1.58),0),
        "terraza":((3.72,-6.48,1.61),-84),
        "pasillo":((-1.45,1.67,1.57),0),
        "recamara-1":((-3.05,-4.93,1.57),-105),
        "bano-1":((-3.07,-.85,1.57),102),
        "recamara-2":((-3.04,.45,1.57),-105),
        "bano-2":((-3.07,4.55,1.57),102),
    }
pano_cameras={}
for name,(position,yaw) in pano_points.items():
    a=math.radians(yaw)
    target=Vector(position)+Vector((math.sin(a),math.cos(a),0))
    pano=camera("360 · "+name,position,target,32)
    pano.data.type="PANO"
    pano.data.panorama_type="EQUIRECTANGULAR"
    pano_cameras[name]=pano
if args.mirador:
    layout=bpy.data.objects.new("Mirador · Planta",None)
    architecture.objects.link(layout)
    for obj in [*architecture.objects,*furniture.objects,*ceiling.objects,*windows.objects,*lights.objects,*cameras.objects]:
        if obj!=layout:
            obj.parent=layout
    layout.scale=(.85,.84,1)
scene.camera=cam_sala
if not args.draft and not args.renders_only:
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.file.pack_all()
    model_name="Mirador" if args.mirador else "Horizonte"
    bpy.ops.wm.save_as_mainfile(filepath=str(out/f"{model_name}.blend"))
    # Export pilot architecture and furniture only. Cameras, HDRI and studio are
    # intentionally separate from the browser model.
    bpy.ops.object.select_all(action="DESELECT")
    for coll in (architecture, furniture, ceiling, windows):
        for obj in coll.objects:
            obj.select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(out/f"{model_name}-origen.glb"), export_format="GLB",
        use_selection=True, export_apply=True, export_cameras=False,
        export_lights=False, export_yup=True,
    )

def render(name, camera_obj, overview=False):
    scene.camera=camera_obj
    scene.render.resolution_x=1250 if overview else 1440
    scene.render.resolution_y=1024 if overview else 960
    scene.render.resolution_percentage=46 if args.draft else args.resolution
    ceiling.hide_render=overview
    # Cut the taller opaque walls in the overview while keeping the same plan.
    cut_objects=[
        obj for obj in architecture.objects
        if (obj.name.startswith("Muro") or obj.name.startswith("División")) and obj.dimensions.z>2
    ]
    original_transforms=[(obj.location.copy(),obj.scale.copy()) for obj in cut_objects]
    for obj in cut_objects:
        if overview:
            obj.scale.z=.41
            obj.location.z=height*.41/2
    studio_ground.hide_render=not overview
    scene.render.filepath=str(out / (f"previa-{name}.jpg" if args.draft else f"render-{name}.png"))
    bpy.ops.render.render(write_still=True)
    for obj, (location, scale) in zip(cut_objects, original_transforms):
        obj.scale = scale
        obj.location = location

shots={"sala":cam_sala, "cocina":cam_cocina, "terraza":cam_terraza, "maqueta":cam_plan}
if args.panoramas:
    scene.cycles.max_bounces = 4
    scene.cycles.diffuse_bounces = 2
    scene.cycles.transmission_bounces = 3
    scene.cycles.adaptive_threshold = .08
    scene.render.resolution_x=args.panorama_width
    scene.render.resolution_y=args.panorama_width//2
    scene.render.resolution_percentage=100
    names=list(pano_cameras)[args.panorama_start:]
    if args.panorama_limit:
        names=names[:args.panorama_limit]
    for name in names:
        scene.camera=pano_cameras[name]
        scene.render.filepath=str(out/f"360-{name}.png")
        bpy.ops.render.render(write_still=True)
elif not args.export_only:
    for name in args.shots:
        render(name, shots[name], name=="maqueta")
