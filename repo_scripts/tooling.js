const { execSync, spawnSync } = require('child_process');

const NIGHTLY_VERSION = "nightly-2020-03-10";
const NIGHTLY_VERSION_BROWSER = "nightly-2020-03-10";
const CARGO_WEB_VERSION = "0.6.24";
const nightlyHost = {
    win32: "x86_64-pc-windows-msvc",
    darwin: "x86_64-apple-darwin",
}[process.platform] || "x86_64-unknown-linux-gnu";
let quiet = process.argv[2] == "-q";

if (spawnSync("rustup", ["--version"]).status === 0) {
    !quiet && console.log("Rustup installed ✅ (OK)");
} else {
    console.log("Rustup missing! 🛑 (FAIL)");
    console.log("Please install from https://rustup.rs");
    process.exit(1);
}

function activeRustToolchain() {
    const result = spawnSync("rustup", ["show", "active-toolchain"], { encoding: 'utf8' });
    return result.status === 0 ? result.stdout.trim().split(/\s+/, 1)[0] : "";
}

function ensureRustNightly(nightly) {
    const fullVersion = nightly + "-" + nightlyHost;
    const activeToolchain = activeRustToolchain();
    if (activeToolchain !== fullVersion) {
        console.log("Wrong version of rust set up ❗️(!)");
        console.log("Active toolchain: " + (activeToolchain || "(none)"));
        console.log("🔧 Overriding with correct nightly (only for this directory)...");
        console.log("> rustup override set " + fullVersion);
        const override = spawnSync("rustup", ["override", "set", fullVersion], { stdio: 'inherit' });
        quiet = false;

        if (override.status !== 0 || activeRustToolchain() !== fullVersion) {
            console.log("Failed to install correct toolchain 🛑 (FAIL)");
            process.exit(1);
        }
    }
    !quiet && console.log("Correct rust nightly set up ✅ (OK)");
}

!quiet && console.log("Checking rust nightly for simulation");
ensureRustNightly(NIGHTLY_VERSION);

process.chdir('./cb_browser_ui');

!quiet && console.log("Checking rust nightly for browser");
ensureRustNightly(NIGHTLY_VERSION_BROWSER);

!quiet && console.log("Checking cargo-web version");

function checkCargoWeb(requiredVersion) {
    try {
        let cargoWebVersion = execSync('cargo-web --version', { encoding: 'utf8' });
        if (cargoWebVersion.includes(requiredVersion)) {
            return true;
        }
        return false;
    } catch (e) {
        console.log("Couldn't run cargo-web", e.message);
        return false;
    }
}

if (checkCargoWeb(CARGO_WEB_VERSION)) {
    !quiet && console.log("Correct cargo-web set up ✅ (OK)");
} else {
    !quiet && console.log("Correct cargo-web not installed yet ❗️(!)");
    console.log("🔧 Installing cargo-web");

    let platform = require("os").platform();

    if (platform == "linux" || platform == "darwin") {
        let url = "https://github.com/koute/cargo-web/releases/download/" + CARGO_WEB_VERSION + "/cargo-web-x86_64-" + (platform == "linux" ? "unknown-linux-gnu.gz" : "apple-darwin.gz");
        console.log("Downloading cargo-web executable from " + url);
        console.log(execSync('curl -L ' + url + ' | gzip -d > cargo-web', { encoding: 'utf8' }));
        console.log("Installing cargo-web executable");
        console.log(execSync('chmod +x cargo-web', { encoding: 'utf8' }));
        console.log(execSync('mkdir -p ~/.cargo/bin', { encoding: 'utf8' }));
        console.log(execSync('mv cargo-web ~/.cargo/bin', { encoding: 'utf8' }));
    } else {
        spawnSync("cargo", ["install", "cargo-web", "--force", "--vers", CARGO_WEB_VERSION],
            { stdio: quiet ? 'ignore' : 'inherit' }
        );
    }

    if (checkCargoWeb(CARGO_WEB_VERSION)) {
        !quiet && console.log("Correct cargo-web set up ✅ (OK)");
    } else {
        console.log("Failed to install cargo-web 🛑 (FAIL)");
        process.exit(1);
    }
}

process.chdir('..');

!quiet && console.log("🔧 Ensuring linting tools are installed...");
spawnSync("rustup", ["component", "add", "rustfmt-preview", "--toolchain", NIGHTLY_VERSION + "-" + nightlyHost],
    { stdio: quiet ? 'ignore' : 'inherit' }
);
spawnSync("rustup", ["component", "add", "clippy-preview", "--toolchain", NIGHTLY_VERSION + "-" + nightlyHost],
    { stdio: quiet ? 'ignore' : 'inherit' }
);
!quiet && console.log("Linting tools set up ✅ (OK)");
