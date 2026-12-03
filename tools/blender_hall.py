"""Build the club hall in metres. Blender's +Y points behind the basket.

The model closes the whole court: end wall with two low stands, both side walls with a
short bench row at half court, the far end wall and one continuous roof."""
import argparse
from math import pi
import sys
from pathlib import Path

import bpy
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[1]
# Inner faces of the hall. The far wall stands behind the other baseline (z = -26.425).
SIDE_X = 10.4
FAR_Y = -28.6
END_Y = 6.18


def material(name, hex_color, emission=0):
    def linear(channel):
        srgb = channel / 255
        return srgb / 12.92 if srgb <= .04045 else ((srgb + .055) / 1.055) ** 2.4

    color = tuple(linear(bytes.fromhex(hex_color)[i]) for i in range(3)) + (1,)
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = color
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    shader.inputs['Base Color'].default_value = color
    shader.inputs['Roughness'].default_value = .95
    shader.inputs['Emission Color'].default_value = color
    shader.inputs['Emission Strength'].default_value = emission
    return mat


def collection(name):
    group = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(group)
    return group


def box(group, name, center, size, mat, radius=0):
    x, y, z = (dimension / 2 for dimension in size)
    verts = [(-x, -y, -z), (x, -y, -z), (x, y, -z), (-x, y, -z),
             (-x, -y, z), (x, -y, z), (x, y, z), (-x, y, z)]
    faces = [(3, 2, 1, 0), (0, 1, 5, 4), (1, 2, 6, 5),
             (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7)]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    obj = bpy.data.objects.new(name, mesh)
    obj.location = center
    group.objects.link(obj)
    mesh.materials.append(mat)
    if radius:
        bevel = obj.modifiers.new('Weiche Kante', 'BEVEL')
        bevel.width = radius
        bevel.segments = 2
        bevel.harden_normals = True
    return obj


def bar(group, name, start, end, size, mat):
    a, b = Vector(start), Vector(end)
    direction = b - a
    obj = box(group, name, (a + b) / 2, (size, size, direction.length), mat, .012)
    obj.rotation_euler = direction.to_track_quat('Z', 'Y').to_euler()
    return obj


def wall_banner(group, text, x, cloth, ink, trim, steel):
    z = 4.12
    box(group, f'Banner {text}', (x, 5.86, z), (2.50, .045, .84), cloth, .018)
    box(group, 'Aufhängung', (x, 5.825, z + .42), (2.60, .055, .052), steel, .014)
    box(group, 'Gedruckte Saumlinie', (x, 5.833, z - .29), (2.22, .012, .038), trim, .008)

    lettering = bpy.data.curves.new(text, 'FONT')
    lettering.body = text
    lettering.align_x = 'CENTER'
    lettering.align_y = 'CENTER'
    lettering.size = .34
    lettering.space_character = 1.14
    lettering.resolution_u = 5
    lettering.offset = .006
    lettering.materials.append(ink)
    obj = bpy.data.objects.new(f'Banneraufschrift {text}', lettering)
    obj.location = (x, 5.824, z + .035)
    obj.rotation_euler.x = pi / 2
    group.objects.link(obj)


def build():
    wall = material('Schieferblau · matte Wand', '36445e')
    steel = material('Vereinsblau · Stahl und Sockel', '19274a')
    pads = material('Petrol · Prallschutz', '22515b')
    timber = material('Honigholz · Sitzbank und Binder', '99795d')
    concrete = material('Betongrau · Stufen', '697582')
    orange = material('Vereinsorange · Markierung', 'cf6b31')
    soffit = material('Warmweiß · Hallendach', 'a59d91')
    glass = material('Kühlweiß · Oberlicht', '92aeb7', emission=.45)

    shell = collection('01 · Stirnwand')
    # Die durchgehende Fläche hinter Brett und Flugbahn bleibt frei von Fugen.
    box(shell, 'Stirnwand', (0, 6.05, 3.8), (20.8, .26, 7.6), wall)
    box(shell, 'Boden hinter dem Auslauf', (0, 4.7, -.035), (20.2, 2.6, .06), steel)
    box(shell, 'Sockel', (0, 5.88, .14), (20.6, .13, .28), steel)
    box(shell, 'Unterzug', (0, 5.79, 5.65), (20.65, .34, .27), steel, .024)
    for side in (-1, 1):
        box(shell, 'Eckstütze', (side * 9.84, 5.62, 2.84), (.27, .49, 5.68), steel, .022)
        box(shell, 'Türzarge', (side * 8.86, 5.85, 1.14), (1.25, .19, 2.28), steel, .035)
        box(shell, 'Geräteraumtür', (side * 8.86, 5.73, 1.105), (1.06, .09, 2.07), pads, .026)
        box(shell, 'Drücker', (side * 8.58, 5.66, 1.02), (.18, .07, .047), orange, .018)

    wall_banner(shell, 'TEAMGEIST', -6.25, steel, soffit, orange, steel)
    wall_banner(shell, 'FAIR PLAY', 6.25, pads, soffit, orange, steel)

    protection = collection('02 · Prallschutz')
    box(protection, 'Trägerplatte', (0, 5.83, .91), (6.2, .14, 1.77), steel, .025)
    for i in range(-3, 4):
        box(protection, 'Wandpolster', (.87 * i, 5.68, .94), (.852, .22, 1.65), pads, .047)

    seating = collection('03 · Zwei niedrige Tribünen')
    # Namen und Koordinaten der Sitzplätze gehen mit dem Modell an die Browser-Instanzen.
    seat_offsets = ((-1.54, -.73, .03, .81, 1.56),
                    (-1.68, -.94, -.17, .62, 1.43),
                    (-1.49, -.67, .10, .89, 1.67))
    for block, side in enumerate((-1, 1)):
        x = side * 5.58
        for row in range(3):
            y, rise = 3.17 + .80 * row, .25 + .29 * row
            box(seating, 'Trittstufe', (x, y + .4, rise / 2), (4.38, .80, rise), concrete, .022)
            box(seating, 'Sitzbankträger', (x, y + .61, rise + .12), (4.21, .22, .24), steel, .014)
            box(seating, 'Sitzbohle', (x, y + .56, rise + .26), (4.26, .36, .12), timber, .03)
            box(seating, 'Markierte Stirnkante', (side * 7.53, y + .29, rise + .012),
                (.29, .094, .025), orange, .009)
            for column, offset in enumerate(seat_offsets[row]):
                seat = bpy.data.objects.new(f'Sitzplatz {block + 1}-{row + 1}-{column + 1}', None)
                seat.location = (x + side * offset, y + .56, rise + .32)
                seat.empty_display_type = 'SPHERE'
                seat.empty_display_size = .08
                seat['clubSeatRow'] = row
                seat['clubSeatBlock'] = block
                seating.objects.link(seat)
        for end_x in (side * 3.33, side * 7.86):
            bar(seating, 'Geländerpfosten vorn', (end_x, 3.62, .2), (end_x, 3.62, 1.04), .063, steel)
            bar(seating, 'Geländerpfosten hinten', (end_x, 5.41, .70), (end_x, 5.41, 1.69), .063, steel)
            bar(seating, 'Handlauf', (end_x, 3.48, .99), (end_x, 5.48, 1.72), .081, steel)

    sides = collection('04 · Seitenwände')
    length = END_Y - FAR_Y
    mid_y = (END_Y + FAR_Y) / 2
    for side in (-1, 1):
        x = side * (SIDE_X + .13)
        box(sides, 'Seitenwand', (x, mid_y, 3.8), (.26, length, 7.6), wall)
        box(sides, 'Seitensockel', (side * (SIDE_X - .065), mid_y, .14), (.13, length - .4, .28), steel)
        # Prallschutz entlang der Spielfläche, unterbrochen von den Stützen.
        box(sides, 'Seitliche Trägerleiste', (side * (SIDE_X - .07), mid_y, 1.86), (.14, length - .6, .09), steel, .012)
        for y in (-28.0, -24.67, -21.34, -18.01, -14.68, -11.34, -8.01, -4.68, -1.35, 1.98, 5.31):
            box(sides, 'Wandstütze', (side * (SIDE_X - .12), y, 2.84), (.24, .34, 5.68), steel, .02)
        for y0, y1 in ((-27.7, -15.0), (-7.9, 4.9)):
            n = round((y1 - y0) / .87)
            for i in range(n):
                y = y0 + (i + .5) * (y1 - y0) / n
                box(sides, 'Seitenpolster', (side * (SIDE_X - .11), y, .98), (.2, (y1 - y0) / n - .03, 1.5), pads, .04)
        box(sides, 'Seitliches Oberlichtband', (side * (SIDE_X - .1), mid_y, 6.25), (.2, length - .6, .95), steel, .02)
        for i in range(17):
            y = FAR_Y + .5 + (i + .5) * (length - 1) / 17
            box(sides, 'Seitliches Oberlicht', (side * (SIDE_X - .19), y, 6.25), (.06, (length - 1) / 17 - .14, .72), glass, .015)
        box(sides, 'Seitentür', (side * (SIDE_X - .08), -11.3, 1.105), (.12, 1.6, 2.07), pads, .026)
        box(sides, 'Seitentürzarge', (side * (SIDE_X - .04), -11.3, 1.14), (.1, 1.85, 2.28), steel, .03)

    bench = collection('05 · Bankreihen an der Mittellinie')
    # Zwei kurze Reihen pro Seite, links und rechts der Tür, mit Zuschauern.
    for block, side in enumerate((-1, 1)):
        for part, (y0, y1) in enumerate(((-14.8, -12.4), (-10.2, -7.8))):
            for row in range(2):
                x, rise = side * (8.95 + .72 * row), .22 + .28 * row
                yc = (y0 + y1) / 2
                box(bench, 'Seitliche Trittstufe', (x, yc, rise / 2), (.72, y1 - y0, rise), concrete, .02)
                box(bench, 'Seitliche Sitzbohle', (x + side * .1, yc, rise + .26), (.34, y1 - y0 - .06, .12), timber, .03)
                box(bench, 'Seitlicher Bankträger', (x + side * .14, yc, rise + .12), (.2, y1 - y0 - .2, .24), steel, .014)
                for column, offset in enumerate((-.85, -.05, .78) if row else (-.62, .3, .98)):
                    seat = bpy.data.objects.new(f'Seitenplatz {block + 1}-{part + 1}-{row + 1}-{column + 1}', None)
                    seat.location = (x + side * .1, yc + offset, rise + .32)
                    seat.empty_display_type = 'SPHERE'
                    seat.empty_display_size = .08
                    seat['clubSeatRow'] = row
                    seat['clubSeatBlock'] = 2 + block
                    bench.objects.link(seat)

    far = collection('06 · Gegenüberliegende Stirnwand')
    box(far, 'Ferne Stirnwand', (0, FAR_Y - .13, 3.8), (2 * SIDE_X + .52, .26, 7.6), wall)
    box(far, 'Ferner Sockel', (0, FAR_Y + .065, .14), (2 * SIDE_X - .2, .13, .28), steel)
    box(far, 'Ferner Unterzug', (0, FAR_Y + .17, 5.65), (2 * SIDE_X - .15, .34, .27), steel, .024)
    for i in range(-3, 4):
        box(far, 'Ferne Wandpolster', (.87 * i, FAR_Y + .12, .94), (.852, .22, 1.65), pads, .047)

    roof = collection('07 · Binder und Oberlichtband')
    # Ein Dach über der ganzen Halle, die Kanten liegen in den Wänden.
    box(roof, 'Dachuntersicht', (0, mid_y, 7.44), (2 * SIDE_X + .52, length + .26, .32), soffit)
    for y in (-28.0, -24.67, -21.34, -18.01, -14.68, -11.34, -8.01, -4.68, -1.35, 1.98, 5.31):
        box(roof, 'Leimholzbinder', (0, y, 7.05), (2 * SIDE_X - .04, .32, .62), timber, .035)
    box(roof, 'Oberlichtrahmen', (0, 5.77, 6.46), (19.1, .34, 1.3), steel, .028)
    for i in range(10):
        box(roof, 'Oberlichtfeld', ((i - 4.5) * 1.89, 5.574, 6.46), (1.79, .085, 1.10), glass, .024)


def frame_model():
    for screen in bpy.data.screens:
        for area in screen.areas:
            if area.type != 'VIEW_3D':
                continue
            space = area.spaces.active
            space.shading.color_type = 'MATERIAL'
            space.overlay.show_overlays = False
            view = space.region_3d
            view.view_location = (0, 3.8, 3.1)
            view.view_rotation = Vector((0, 1, -.10)).to_track_quat('-Z', 'Y')
            view.view_distance = 15
            view.view_perspective = 'PERSP'


def export_glb(path):
    # Die Blend-Datei behält benannte Einzelteile. Das Browser-Modell bündelt sie
    # zu einem Mesh mit je einem glTF-Primitive pro Material.
    objects = list(bpy.context.scene.objects)
    depsgraph = bpy.context.evaluated_depsgraph_get()
    copies = []
    for source in objects:
        if source.type not in {'MESH', 'FONT'}:
            continue
        obj = bpy.data.objects.new(source.name, bpy.data.meshes.new_from_object(
            source.evaluated_get(depsgraph)))
        bpy.context.scene.collection.objects.link(obj)
        obj.matrix_world = source.matrix_world
        obj.select_set(True)
        copies.append(obj)
    bpy.context.view_layer.objects.active = copies[0]
    bpy.ops.object.join()
    bpy.context.object.name = 'Vereinshalle'
    for seat in objects:
        if seat.type == 'EMPTY':
            seat.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(path), use_selection=True,
                              export_yup=True, export_extras=True, export_animations=False)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--out', type=Path, default=ROOT)
    args = parser.parse_args(sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else [])
    args.out.mkdir(parents=True, exist_ok=True)
    bpy.ops.wm.read_factory_settings(use_empty=True)
    build()
    frame_model()
    bpy.context.preferences.filepaths.save_version = 0
    bpy.ops.wm.save_as_mainfile(filepath=str((args.out / 'vereinshalle.blend').resolve()), compress=True)
    export_glb((args.out / 'vereinshalle.glb').resolve())


if __name__ == '__main__':
    main()
