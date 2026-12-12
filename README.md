# Enlarger

Prints the photo the way a darkroom prints a negative: through an enlarger, onto variable-contrast paper. Choose **Monochrome** or **Plate** in the panel; **Off** leaves the photo as it is.

- **Grade.** The paper's contrast, from grade 00 (softest) to 5 (hardest), with half grades between. A grade is made the way split-grade printers make it, from a soft exposure and a hard one: the soft light shapes the highlights and the hard light the shadows. Changing the grade keeps mid-grey where it was.
- **Exposure time.** Printing time in stops, three either way: more time prints darker. A stop of time moves the print about 1.7 stops of the scene, because the negative compresses the scene.
- **Taking filter** (Monochrome). A contrast filter over the lens when the negative was taken: Yellow (#8), Yellow-green (#11), Orange (#16), Red (#25), Green (#58) or Blue (#47). Each lightens its own colour and darkens the opposite.
- **Taking filters** (Plate). A colour print made from three plates, taken through red, green and blue and printed through the same paper. *Camera* takes the photo's own colours. *Wratten* puts red 25, green 58 and blue 47 glass in front of the camera's channels: the softer palette of the early three-colour process. *Channels* takes the camera's channels as they recorded them: calmer still.
- **Lamps** (Plate). The red and blue lamps of the projector, in stops, two either way, against green: the print's colour balance. Because the paper isn't linear, a lamp moves that colour's whole tone scale, not just its brightness.

The print starts from the paper's base exposure: the grey card prints as a mid-grey and a scene value of 1 as a textured white, a little below the paper's own white. Brighter light prints lighter still, towards the paper's white, as it does from a dense negative, so a photo's highlights reach the paper's white: the paper reads the scene as it was before Safelight's highlight shoulder. Hover a control for what it does.

Everything is stored per photo, undoes and redoes, takes part in presets and Copy/Paste, and renders the same in Develop, thumbnails and export.

## Honest notes

- The paper is one paper, modelled on a measured variable-contrast resin-coated paper: the soft pass follows its grade-00 curve, the hard pass a fitted curve with grade 5's range, and the grade names come from the published ISO ranges of the grades.
- Plate and Monochrome work on the channels of **a typical camera**, rebuilt from the photo's colours through one fixed colour matrix (a current full-frame sensor's), not your camera's. *Camera* undoes that matrix again, so it prints the photo's colours as developed.
- The filters are **approximations**: typical filter curves averaged over typical camera channels, not a spectral calculation.
- The paper is the finished print. Print with the default tone mapper; another tone mapper maps the print's tones again.

## The maths

A scene value *L* (grey card 0.18) exposes the paper by log₁₀ *E* = log₁₀ 2 · (*t* − 0.6 log₂ *L*), *t* the time in stops: a negative of gamma 0.6. The soft pass is a logistic of a cubic fitted to the measured grade-00 curve, with a toe below it; the hard pass is a normal distribution in log exposure with an ISO range of 50. Both are matched in speed. The two share the silver, *D*/*D*max = 1 − (1 − *a*)(1 − *b*), with *D*max 2.0, and the print is the reflectance 10^−*D* with the paper's black taken to the output's black. The base exposure is the pair of times that prints the grey card at density 0.67 and the clip at 0.10.

The grade is the hard time over the soft, in twelfths of a stop; its name is read from the pair's ISO range. The exposure time is what both times hold beyond the pair of that grade that prints the grey card at 0.67.

On the GPU each pass is a table over 16 stops of exposure, 2048 entries, read with linear interpolation: within a part in a thousand of the exact print.

## Languages

From 1.1.0, on Safelight 3.2.11 or newer, the panel follows Safelight's language: English, French, German, Simplified Chinese and Traditional Chinese. The translations are in `locales/`, keyed by the English text. Undo's step names stay in English, because they are saved with the edit.

## Requirements

Safelight 3.2.11 or later.

## Development

```
npm install
npm test          # paper model, taking filters, params, stages, panel
npm run test:gpu  # the stages on the real renderer, in a SafeLight checkout (SAFELIGHT_CORE)
npm run build
```

## Credits and licence

The paper model, the taking filters, the plates and the lamps are ported from **Mimizan** by Dragan Bojovic (https://github.com/Draganito/mimizan), GPL-3.0-or-later: `crates/mimizan-core/src/paper.rs`, `mix.rs`, `plate.rs`, `tone.rs`, `print.rs` and `zone.rs`. The paper's curve and grade ranges are Mimizan's fit to Ilford Multigrade RC Deluxe datasheet data. See [NOTICE](NOTICE).

GPL-3.0-or-later. See [LICENSE](LICENSE).
