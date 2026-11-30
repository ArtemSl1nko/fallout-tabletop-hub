{
  config,
  lib,
  pkgs,
  ...
}: let
  cfg = config.services.fallout-tabletop-hub;
in {
  options.services.fallout-tabletop-hub = {
    enable = lib.mkEnableOption "Fallout tabletop hub";

    package = lib.mkOption {
      type = lib.types.package;
      description = "Package to run.";
    };

    host = lib.mkOption {
      type = lib.types.str;
      default = "127.0.0.1";
      description = "Address the server listens on.";
    };

    port = lib.mkOption {
      type = lib.types.port;
      default = 3001;
      description = "Port the server listens on.";
    };

    openFirewall = lib.mkOption {
      type = lib.types.bool;
      default = false;
      description = "Open the server port in the firewall.";
    };

    user = lib.mkOption {
      type = lib.types.str;
      default = "fallout-tabletop-hub";
      description = "User the service runs as.";
    };

    group = lib.mkOption {
      type = lib.types.str;
      default = "fallout-tabletop-hub";
      description = "Group the service runs as.";
    };

    stateDir = lib.mkOption {
      type = lib.types.str;
      default = "fallout-tabletop-hub";
      description = "Directory under /var/lib holding persisted rooms.";
    };

    environment = lib.mkOption {
      type = lib.types.attrsOf lib.types.str;
      default = {};
      description = "Extra environment variables.";
    };

    environmentFile = lib.mkOption {
      type = lib.types.nullOr lib.types.path;
      default = null;
      description = "Environment file loaded by systemd.";
    };

    nginx = {
      enable = lib.mkEnableOption "nginx reverse proxy";

      domain = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        description = "Virtual host name.";
      };

      enableACME = lib.mkOption {
        type = lib.types.bool;
        default = true;
        description = "Request an ACME certificate and force SSL.";
      };
    };
  };

  config = lib.mkIf cfg.enable {
    assertions = [
      {
        assertion = !cfg.nginx.enable || cfg.nginx.domain != null;
        message = "services.fallout-tabletop-hub.nginx.domain must be set when nginx is enabled.";
      }
    ];

    users.users = lib.mkIf (cfg.user == "fallout-tabletop-hub") {
      fallout-tabletop-hub = {
        isSystemUser = true;
        group = cfg.group;
        home = "/var/lib/${cfg.stateDir}";
      };
    };

    users.groups = lib.mkIf (cfg.group == "fallout-tabletop-hub") {
      fallout-tabletop-hub = {};
    };

    systemd.services.fallout-tabletop-hub = {
      description = "Fallout tabletop hub";
      wantedBy = ["multi-user.target"];
      after = ["network-online.target"];
      wants = ["network-online.target"];

      environment =
        {
          NODE_ENV = "production";
          HOST = cfg.host;
          PORT = toString cfg.port;
          PERSISTENCE_DIR = "/var/lib/${cfg.stateDir}/rooms";
        }
        // cfg.environment;

      serviceConfig = {
        ExecStart = lib.getExe cfg.package;
        User = cfg.user;
        Group = cfg.group;
        StateDirectory = cfg.stateDir;
        StateDirectoryMode = "0750";
        WorkingDirectory = "/var/lib/${cfg.stateDir}";
        EnvironmentFile = lib.mkIf (cfg.environmentFile != null) cfg.environmentFile;
        Restart = "on-failure";
        RestartSec = 5;

        NoNewPrivileges = true;
        PrivateTmp = true;
        PrivateDevices = true;
        ProtectSystem = "strict";
        ProtectHome = true;
        ProtectKernelTunables = true;
        ProtectKernelModules = true;
        ProtectKernelLogs = true;
        ProtectControlGroups = true;
        ProtectClock = true;
        ProtectHostname = true;
        RestrictAddressFamilies = ["AF_INET" "AF_INET6" "AF_UNIX"];
        RestrictNamespaces = true;
        RestrictRealtime = true;
        RestrictSUIDSGID = true;
        LockPersonality = true;
        SystemCallArchitectures = "native";
        CapabilityBoundingSet = "";
        UMask = "0027";
      };
    };

    networking.firewall.allowedTCPPorts = lib.mkIf cfg.openFirewall [cfg.port];

    services.nginx = lib.mkIf cfg.nginx.enable {
      enable = true;
      recommendedProxySettings = lib.mkDefault true;
      virtualHosts.${cfg.nginx.domain} = {
        forceSSL = cfg.nginx.enableACME;
        enableACME = cfg.nginx.enableACME;
        locations."/" = {
          proxyPass = "http://${cfg.host}:${toString cfg.port}";
          proxyWebsockets = true;
        };
      };
    };
  };
}
