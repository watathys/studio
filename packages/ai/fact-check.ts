// The research team in Atonom, the scripts written from what it found, and the one check before a script becomes a video.
export { AtonomError } from "./src/clients/atonom";
export { StudyLookupError } from "./src/clients/europepmc";
export { EMPLOYEES, type Employee } from "./src/atonom-team/employees";
export { TeamAnswerError, type FoundPage } from "./src/atonom-team/read-answer";
export { researchTeam, type Complaint, type PageLink, type ResearchTeam } from "./src/atonom-team/run-team";
export { setUpTeam } from "./src/atonom-team/set-up";
export { openSources, type ReadPage, type Source } from "./src/fact-check/open-sources";
export { checkVersion, type CheckInput, type TextChange, type VersionCheck } from "./src/scripts/check-version";
export { writeVersions, type WriteInput, type WrittenVersion } from "./src/scripts/write-versions";
