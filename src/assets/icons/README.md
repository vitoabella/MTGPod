# Icons from Icons8

Three pictures for the pod page's owner strip, from Icons8's **Pixels** style. That
style is monochrome, so each picture was taken in the page's own cream ink
(`#f4efdc`) and stands on the cabinet black without a plate of its own.

| File | Icons8 icon | Id | Style |
| --- | --- | --- | --- |
| `pod-settings.png` | Settings | `pfmLmIlTxuRU` | Pixels |
| `invite-link.png` | Link | `of3rVWGDw8e5` | Pixels |
| `add-player.png` | Profile (a person in a circle) | `bEGAQGttowNl` | Pixels |
| `google.png` | Google | `17949` | Color |

Each file is 64 by 64 pixels, which is exactly twice the 32px plate the style draws
on, so the button draws it at 32px with `image-rendering: pixelated` and its cells
stay square on a high-density screen. They were fetched through the Icons8 MCP
server's `get_icon_png_url` with `size=64` and `color=f4efdc`; the links it returns
are permanent, and these files are the copies the app ships.

`google.png` is the exception on every count. It is the colored Google mark, which
is never recolored or pixelated, so it is a plain 48px picture that the sign-in
screen draws at 20px.

Icons by [Icons8](https://icons8.com).
