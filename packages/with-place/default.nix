{ writeShellApplication, flock }:
writeShellApplication {
  name = "with-place";
  runtimeInputs = [ flock ];
  text = builtins.readFile ./with-place.sh;
}
