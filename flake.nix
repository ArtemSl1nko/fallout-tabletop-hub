{
  description = "Fallout tabletop hub";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs = {
    self,
    nixpkgs,
  }: let
    systems = ["x86_64-linux" "aarch64-linux"];
    forAllSystems = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
  in {
    packages = forAllSystems (pkgs: rec {
      fallout-tabletop-hub = pkgs.callPackage ./nix/package.nix {};
      default = fallout-tabletop-hub;
    });

    overlays.default = final: _prev: {
      fallout-tabletop-hub = final.callPackage ./nix/package.nix {};
    };

    nixosModules.default = {pkgs, ...}: {
      imports = [./nix/module.nix];
      services.fallout-tabletop-hub.package =
        nixpkgs.lib.mkDefault self.packages.${pkgs.stdenv.hostPlatform.system}.default;
    };

    formatter = forAllSystems (pkgs: pkgs.alejandra);
  };
}
