# Image Compressor

Compress, resize and convert many images at once in the browser, compare each result with its original, and download them one by one or as a ZIP. Images never leave the device; only each member's saved presets are stored.

Inspired by https://squoosh.toototech.com

Built with [oss.new](https://oss.new) for [EveryApp](https://github.com/every-app/every-app).

## Features

- Add images by dropping, pasting, picking files or loading the bundled samples.
- Set one output format, quality and maximum size for the whole batch, and save settings as private presets with a default.
- Compress the whole batch on your own device and see each image's savings and the total.
- Compare an original and its result with a divider, zoom and pan, and give that image its own settings.
- Download each result, or all of them as one ZIP.

Left out: accounts and sign-in, which your Gateway handles; installing as an offline app; analytics and ads; extra codecs and expert encoder options; command-line tools.

## Setup

```sh
pnpm install
pnpm dev          # run locally behind the dev Gateway
pnpm test         # unit tests
pnpm run deploy   # deploy to your Cloudflare account through your Gateway
```

The release checks in `checks/` run against a packaged release with the oss.new runtime. The app needs no secrets or settings: its D1 database is created on deploy.

## Limitations

- Images live only in the open page: leaving or reloading the Compress page clears the batch.
- AVIF encoding is slow on large images, as it runs on one thread.
- Animated GIFs use their first frame and are saved as PNG when the format is kept.
