# timecop

Display information about where time is spent while Lumine loads.

Fork of [pulsar-edit/pulsar](https://github.com/pulsar-edit/pulsar) (`packages/timecop`).

Closing Timecop or disabling the package cancels pending startup timing updates.

## Features

- **Startup breakdown** shows the time spent loading the renderer core, discovering and loading packages, activating packages and restoring the window.
- **Compile cache** reports JavaScript and TypeScript compilations, module analysis cache hits and misses, and whether the V8 bytecode cache is enabled.
- **Package and theme timings** highlight individual loads and activations that took longer than 5ms.

![The timecop view in Lumine.](.github/demo.png)

## Reading the report

Startup Time shows elapsed times. Package loading includes discovery. Package activation includes synchronous setup and the wait for package resources. Activation and restore can overlap, so adding the rows can overstate the window load time.

The Package Loading list adds each package's metadata, main module and initialization times. Its total sums the rounded measurements for individual packages and excludes shared work such as discovery. Package Activation reports the elapsed time for the initial batch when available. Select a package name to open its settings.

Compile Cache shows a snapshot of renderer activity. JavaScript includes JSX and TypeScript includes TSX. The V8 indicator shows whether the bytecode cache is enabled. Older editor versions omit measurements they do not provide.

## Installation

To install `timecop` search for it in the Install pane of the Lumine settings, or run the command `lumine --install lumine-code/timecop`.

## Commands

Commands available in `lumine-workspace`:

- `timecop:view`: open the Timecop view with load timing details.

## Customization

Change the background of the Timecop panel by adding CSS to your `styles.css`:

```css
.timecop .timecop-panel {
  background-color: #21252b;
}
```

## Contributing

Got ideas to make this package better, found a bug, or want to help add new features? Just drop your thoughts on GitHub. Any feedback is welcome!
