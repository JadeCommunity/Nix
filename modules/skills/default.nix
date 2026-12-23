{ ... }:
{
  # The skills that every Jade repository shares. profiles/repository imports this module, and so does the Jade
  # workspace, which has no profile. Pi looks for .agents/skills/ up to the root of a Git repository, so a repository or
  # a worktree sees its own links and never those of the workspace.
  pi.skills.jade-code = ../../assets/skills/jade-code;
  pi.skills.jade-planning = ../../assets/skills/jade-planning;
  pi.skills.jade-tooling = ../../assets/skills/jade-tooling;
  pi.skills.jade-workflow = ../../assets/skills/jade-workflow;
}
