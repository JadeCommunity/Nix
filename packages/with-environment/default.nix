{ writeShellApplication }:
writeShellApplication {
  name = "with-environment";
  text = builtins.readFile ./with-environment.sh;
}
