import type { ReactNode } from "react";

/** Lines of a heading that slide out from behind their own baseline. Read as one sentence. */
export const Rise = ({ lines }: { lines: ReactNode[] }) => lines.map((l, i) => <span key={i} className="rise"><span>{l}{i < lines.length - 1 && " "}</span></span>);
