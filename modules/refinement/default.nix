{ ... }:
{
  # The skill works on the planning database, which only the Jade workspace sees, so the workspace imports
  # this module and the repository profiles do not.
  pi.skills.refinement = ../../assets/skills/refinement;
}
