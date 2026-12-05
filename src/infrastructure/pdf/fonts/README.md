# Noto Sans for policy PDFs

`NotoSans-Regular.ttf` is the static Noto Sans Regular font, version 2.015, covering Vietnamese.
`OFL.txt` contains its SIL Open Font License 1.1. Both files are copied unchanged from `src/cli/seed/assets/fonts/`.

Original sources:

- Font: https://github.com/notofonts/notofonts.github.io/blob/28b15b4b43b7bed62b5cf6e6b0b5ff5846270535/fonts/NotoSans/full/ttf/NotoSans-Regular.ttf
- License: https://github.com/notofonts/latin-greek-cyrillic/blob/ffaec0a756877220dbf718ce08b8479a0be82479/OFL.txt

`nest-cli.json` copies `infrastructure/pdf/fonts/*` into `dist` for the runtime image.
`pdf-font.ts` loads the bytes once using the same relative location under `src` and `dist`.
