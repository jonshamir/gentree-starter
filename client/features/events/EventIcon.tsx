import { AirplaneLandingIcon } from "@phosphor-icons/react/dist/csr/AirplaneLanding";
import { ArrowsLeftRightIcon } from "@phosphor-icons/react/dist/csr/ArrowsLeftRight";
import { BabyIcon } from "@phosphor-icons/react/dist/csr/Baby";
import { BookOpenIcon } from "@phosphor-icons/react/dist/csr/BookOpen";
import { BriefcaseIcon } from "@phosphor-icons/react/dist/csr/Briefcase";
import { DotOutlineIcon } from "@phosphor-icons/react/dist/csr/DotOutline";
import { GraduationCapIcon } from "@phosphor-icons/react/dist/csr/GraduationCap";
import { HouseIcon } from "@phosphor-icons/react/dist/csr/House";
import { IdentificationCardIcon } from "@phosphor-icons/react/dist/csr/IdentificationCard";
import { LeafIcon } from "@phosphor-icons/react/dist/csr/Leaf";
import { LockSimpleIcon } from "@phosphor-icons/react/dist/csr/LockSimple";
import { MedalIcon } from "@phosphor-icons/react/dist/csr/Medal";
import { ScrollIcon } from "@phosphor-icons/react/dist/csr/Scroll";
import { ShieldIcon } from "@phosphor-icons/react/dist/csr/Shield";
import { SignatureIcon } from "@phosphor-icons/react/dist/csr/Signature";
import { SuitcaseIcon } from "@phosphor-icons/react/dist/csr/Suitcase";
import type { Icon } from "@phosphor-icons/react";
import { RingsIcon } from "@/features/tree/icons";
import type { EventType } from "@shared/family/types";

const ICONS: Record<Exclude<EventType, "marriage">, Icon> = {
  birth: BabyIcon,
  death: LeafIcon,
  immigration: AirplaneLandingIcon,
  migration: ArrowsLeftRightIcon,
  residence: HouseIcon,
  name_change: SignatureIcon,
  military: ShieldIcon,
  education: GraduationCapIcon,
  career: BriefcaseIcon,
  award: MedalIcon,
  imprisonment: LockSimpleIcon,
  publication: BookOpenIcon,
  travel: SuitcaseIcon,
  census: ScrollIcon,
  naturalization: IdentificationCardIcon,
  other: DotOutlineIcon,
};

/** A small icon for an event's type. Decorative: the title says what it is. */
export function EventIcon({
  type,
  size = 16,
  bold = false,
}: {
  type: EventType;
  size?: number;
  /** Phosphor's bold weight, with the rings drawn to match. */
  bold?: boolean;
}) {
  if (type === "marriage")
    // Phosphor's bold stroke is 24/256 of the icon; the rings' box is 14.
    return bold ? (
      <RingsIcon size={size} strokeWidth={(24 / 256) * 14} />
    ) : (
      <RingsIcon />
    );
  const I = ICONS[type] ?? DotOutlineIcon;
  return (
    <I size={size} weight={bold ? "bold" : "regular"} aria-hidden="true" />
  );
}
