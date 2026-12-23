"""Rebuild the two weights with python fonts/redraw.py after npm ci (requires fontTools)."""
from fontTools.ttLib import TTFont
from fontTools.pens.ttGlyphPen import TTGlyphPen

for weight, style in [(500,'Medium'),(700,'Bold')]:
    font=TTFont(f'node_modules/@fontsource/pixelify-sans/files/pixelify-sans-latin-{weight}-normal.woff')
    def draw(name,*paths):
        pen=TTGlyphPen(None)
        for path in paths:
            pen.moveTo(path[0])
            for point in path[1:]:
                pen.lineTo(point)
            pen.closePath()
        font['glyf'][name]=pen.glyph()

    # Closed upper counter, open lower aperture. Accented composites inherit e.
    w=100 if weight==500 else 116
    draw('e',[(150,-12),(150,76),(60,76),(60,366),(150,366),(150,456),
              (440,456),(440,366),(531,366),(531,182),(60+w,182),
              (60+w,78),(485,78),(485,-12)],
             [(60+w,264),(531-w,264),(531-w,366),(60+w,366)])
    draw('f',[(170,-12),(170,323),(60,323),(60,323+w),(170,323+w),
              (170,552),(255,552),(255,638),(520,638),(520,638-w),
              (170+w,638-w),(170+w,323+w),(463,323+w),(463,323),
              (170+w,323),(170+w,-12)])
    names={1:'Natal Pixel',2:style,3:'Natal Pixel '+style,4:'Natal Pixel '+style,
           6:'NatalPixel-'+style,16:'Natal Pixel',17:style}
    for record in font['name'].names:
        if record.nameID in names:
            record.string=names[record.nameID].encode(record.getEncoding())
    font.save(f'fonts/natal-{weight}.woff')
