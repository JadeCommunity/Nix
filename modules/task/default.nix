{ ... }:
{
  # The workspace links the skill so the supervisor can read it and pass its path to subagents with --skill.
  # A repository profile does not import it, because a profile reaches a repository only after a lock update.
  pi.skills.task = ../../assets/skills/task;
}
