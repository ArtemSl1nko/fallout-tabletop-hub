{
  lib,
  buildNpmPackage,
  nodejs_22,
  makeWrapper,
}:
buildNpmPackage {
  pname = "fallout-tabletop-hub";
  version = "1.0.0";

  src = lib.fileset.toSource {
    root = ../.;
    fileset = lib.fileset.unions [
      ../package.json
      ../package-lock.json
      ../tsconfig.base.json
      ../client
      ../server
      ../shared
    ];
  };

  nodejs = nodejs_22;
  npmDepsHash = "sha256-6kZSVuom83vGlOktjk1kG53SpzAj+0+pVl32bMUx6fo=";

  nativeBuildInputs = [makeWrapper];

  installPhase = ''
    runHook preInstall

    npm prune --omit=dev --no-audit --no-fund

    mkdir -p $out/lib/fallout-tabletop-hub/server $out/lib/fallout-tabletop-hub/client $out/bin
    cp -r package.json node_modules $out/lib/fallout-tabletop-hub/
    cp -r server/dist server/data server/package.json $out/lib/fallout-tabletop-hub/server/
    cp -r client/dist $out/lib/fallout-tabletop-hub/client/

    makeWrapper ${lib.getExe nodejs_22} $out/bin/fallout-tabletop-hub \
      --add-flags $out/lib/fallout-tabletop-hub/server/dist/server/index.js \
      --set-default NODE_ENV production

    runHook postInstall
  '';

  meta = {
    description = "Multiplayer Fallout board game and Texas Hold'em hub";
    mainProgram = "fallout-tabletop-hub";
    platforms = lib.platforms.linux;
  };
}
