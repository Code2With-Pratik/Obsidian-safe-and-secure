"use client";

import * as React from "react";
import { AnimateIcon, useAnimateIconContext } from "@animate-ui/react/icons";
import { motion, type Variants } from "motion/react";
import type { LucideIcon } from "lucide-react";
import { useIconContainerHover } from "./use-icon-container-hover";
import {
  AlignCenter as AlignCenterSource,
  AlignLeft as AlignLeftSource,
  AlignRight as AlignRightSource,
  ArrowUpRight as ArrowUpRightSource,
  AtSign as AtSignSource,
  Ban as BanSource,
  Bold as BoldSource,
  Briefcase as BriefcaseSource,
  Bug as BugSource,
  CheckSquare as CheckSquareSource,
  Circle as CircleSource,
  Code2 as Code2Source,
  Command as CommandSource,
  Eraser as EraserSource,
  FileAudio as FileAudioSource,
  FileCode as FileCodeSource,
  FileImage as FileImageSource,
  FileVideo as FileVideoSource,
  Film as FilmSource,
  Github as GithubSource,
  Hand as HandSource,
  HardDrive as HardDriveSource,
  Hash as HashSource,
  History as HistorySource,
  ImagePlus as ImagePlusSource,
  Inbox as InboxSource,
  Languages as LanguagesSource,
  Laptop as LaptopSource,
  LayoutGrid as LayoutGridSource,
  MessagesSquare as MessagesSquareSource,
  Monitor as MonitorSource,
  MousePointer2 as MousePointer2Source,
  Navigation as NavigationSource,
  Pen as PenSource,
  PhoneMissed as PhoneMissedSource,
  PhoneOff as PhoneOffSource,
  PlayCircle as PlayCircleSource,
  QrCode as QrCodeSource,
  ScanLine as ScanLineSource,
  ScreenShare as ScreenShareSource,
  Shield as ShieldSource,
  ShieldAlert as ShieldAlertSource,
  ShieldOff as ShieldOffSource,
  Smile as SmileSource,
  Square as SquareSource,
  StickyNote as StickyNoteSource,
  Tablet as TabletSource,
  Twitter as TwitterSource,
  Unlock as UnlockSource,
  UserMinus as UserMinusSource,
  UserPlus as UserPlusSource,
  Video as VideoSource,
  VideoOff as VideoOffSource,
  Wrench as WrenchSource,
} from "lucide-react";

type FallbackProps = Omit<React.ComponentProps<LucideIcon>, "ref"> & {
  animateOnHover?: boolean | string;
};

const fallbackVariants = {
  initial: { scale: 1, rotate: 0, y: 0 },
  animate: {
    scale: [1, 1.12, 1],
    rotate: [0, -5, 5, 0],
    y: [0, -1, 0],
    transition: { duration: 0.5, ease: "easeInOut" },
  },
} satisfies Variants;

function FallbackMotion({
  icon: Icon,
  ref,
  ...props
}: Omit<FallbackProps, "animateOnHover"> & {
  icon: LucideIcon;
  ref: React.Ref<HTMLSpanElement>;
}) {
  const { controls } = useAnimateIconContext();

  return (
    <motion.span
      ref={ref}
      className="inline-flex items-center justify-center"
      variants={fallbackVariants}
      initial="initial"
      animate={controls}
    >
      <Icon {...props} />
    </motion.span>
  );
}

function createAnimatedFallback(icon: LucideIcon) {
  function AnimatedFallback({
    animateOnHover = "default",
    ...props
  }: FallbackProps) {
    const { ref, hovered } = useIconContainerHover<HTMLSpanElement>();

    return (
      <AnimateIcon animate={hovered ? animateOnHover : false}>
        <FallbackMotion icon={icon} ref={ref} {...props} />
      </AnimateIcon>
    );
  }

  AnimatedFallback.displayName = `Animated${icon.displayName ?? "Icon"}`;
  return AnimatedFallback;
}

export { TriangleAlert as AlertTriangle } from "./triangle-alert";
export { Archive } from "./archive";
export { ArrowLeft } from "./arrow-left";
export { ArrowRight } from "./arrow-right";
export { ArrowUp } from "./arrow-up";
export { ChartBar as BarChart3 } from "./chart-bar";
export { Bell } from "./bell";
export { BellOff } from "./bell-off";
export { BookOpen } from "./book-open";
export { Calendar } from "./calendar";
export { CalendarClock } from "./calendar-clock";
export { Camera } from "./camera";
export { Check } from "./check";
export { CheckCheck } from "./check-check";
export { CircleCheckBig as CheckCircle2 } from "./circle-check-big";
export { ChevronDown } from "./chevron-down";
export { ChevronLeft } from "./chevron-left";
export { ChevronRight } from "./chevron-right";
export { ChevronUp } from "./chevron-up";
export { Clock } from "./clock";
export { Compass } from "./compass";
export { CircleUserRound as Contact } from "./circle-user-round";
export { Copy, Copy as CopyIcon } from "./copy";
export { Crown } from "./crown";
export { Download } from "./download";
export { ExternalLink } from "./external-link";
export { Eye } from "./eye";
export { EyeOff } from "./eye-off";
export { File } from "./file";
export { FileText } from "./file-text";
export { Flag } from "./flag";
export { Flame } from "./flame";
export { Folder } from "./folder";
export { Forward, Forward as ForwardIcon } from "./forward";
export { Ghost, Ghost as GhostIcon } from "./ghost";
export { Globe } from "./globe";
export { GraduationCap } from "./graduation-cap";
export { Group } from "./group";
export { Headphones } from "./headphones";
export { Heart } from "./heart";
export { House as Home } from "./house";
export { Image, Image as ImageIcon } from "./image";
export { KeyRound } from "./key-round";
export { Layers } from "./layers";
export { Lightbulb } from "./lightbulb";
export { Link, Link as LinkIcon } from "./link";
export { Link2 } from "./link-2";
export { List } from "./list";
export { LoaderCircle as Loader2 } from "./loader-circle";
export { Lock } from "./lock";
export { LockKeyhole } from "./lock-keyhole";
export { LogOut } from "./log-out";
export { Mail } from "./mail";
export { MapPin } from "./map-pin";
export { Maximize as Maximize2 } from "./maximize";
export { MessageCircle } from "./message-circle";
export { MessageCircleMore } from "./message-circle-more";
export { MessageSquare } from "./message-square";
export { MessageSquarePlus } from "./message-square-plus";
export { Mic } from "./mic";
export { MicOff } from "./mic-off";
export { Minus } from "./minus";
export { Moon } from "./moon";
export { Ellipsis as MoreHorizontal } from "./ellipsis";
export { EllipsisVertical as MoreVertical } from "./ellipsis-vertical";
export { Music, Music as Music2, Music as MusicIcon } from "./music";
export { Palette } from "./palette";
export { Pause } from "./pause";
export { Pencil } from "./pencil";
export { PencilRuler } from "./pencil-ruler";
export { Phone } from "./phone";
export { PhoneCall } from "./phone-call";
export { PhoneIncoming } from "./phone-incoming";
export { PhoneOutgoing } from "./phone-outgoing";
export { Pin, Pin as PinIcon } from "./pin";
export { PinOff } from "./pin-off";
export { Pipette } from "./pipette";
export { PlaneTakeoff as Plane } from "./plane-takeoff";
export { Play } from "./play";
export { Plus } from "./plus";
export { Radio } from "./radio";
export { Redo2 } from "./redo-2";
export { RefreshCcw } from "./refresh-ccw";
export { Reply } from "./reply";
export { RotateCcw } from "./rotate-ccw";
export { RotateCw } from "./rotate-cw";
export { Scroll as ScrollText } from "./scroll";
export { Search } from "./search";
export { Send } from "./send";
export { Settings } from "./settings";
export { Shapes } from "./shapes";
export { Share2 } from "./share-2";
export { ShieldCheck } from "./shield-check";
export { Smartphone } from "./smartphone";
export { Sparkles } from "./sparkles";
export { Star } from "./star";
export { Sun } from "./sun";
export { Timer } from "./timer";
export { Trash } from "./trash";
export { Trash2 } from "./trash-2";
export { TrendingUp } from "./trending-up";
export { Type, Type as TypeIcon } from "./type";
export { Undo2 } from "./undo-2";
export { Ungroup } from "./ungroup";
export { Upload } from "./upload";
export { UserRound as User2 } from "./user-round";
export { Users, Users as UsersIcon } from "./users";
export { Volume2 } from "./volume-2";
export { VolumeX } from "./volume-x";
export { WandSparkles as Wand2 } from "./wand-sparkles";
export { X, X as XIcon } from "./x";

export const AlignCenter = createAnimatedFallback(AlignCenterSource);
export const AlignLeft = createAnimatedFallback(AlignLeftSource);
export const AlignRight = createAnimatedFallback(AlignRightSource);
export const ArrowUpRight = createAnimatedFallback(ArrowUpRightSource);
export const AtSign = createAnimatedFallback(AtSignSource);
export const Ban = createAnimatedFallback(BanSource);
export const Bold = createAnimatedFallback(BoldSource);
export const Briefcase = createAnimatedFallback(BriefcaseSource);
export const Bug = createAnimatedFallback(BugSource);
export const CheckSquare = createAnimatedFallback(CheckSquareSource);
export const Circle = createAnimatedFallback(CircleSource);
export const Code2 = createAnimatedFallback(Code2Source);
export const Command = createAnimatedFallback(CommandSource);
export const Eraser = createAnimatedFallback(EraserSource);
export const FileAudio = createAnimatedFallback(FileAudioSource);
export const FileCode = createAnimatedFallback(FileCodeSource);
export const FileImage = createAnimatedFallback(FileImageSource);
export const FileVideo = createAnimatedFallback(FileVideoSource);
export const Film = createAnimatedFallback(FilmSource);
export const Github = createAnimatedFallback(GithubSource);
export const Hand = createAnimatedFallback(HandSource);
export const HardDrive = createAnimatedFallback(HardDriveSource);
export const Hash = createAnimatedFallback(HashSource);
export const History = createAnimatedFallback(HistorySource);
export const ImagePlus = createAnimatedFallback(ImagePlusSource);
export const Inbox = createAnimatedFallback(InboxSource);
export const Languages = createAnimatedFallback(LanguagesSource);
export const Laptop = createAnimatedFallback(LaptopSource);
export const LayoutGrid = createAnimatedFallback(LayoutGridSource);
export const MessagesSquare = createAnimatedFallback(MessagesSquareSource);
export const Monitor = createAnimatedFallback(MonitorSource);
export const MousePointer2 = createAnimatedFallback(MousePointer2Source);
export const Navigation = createAnimatedFallback(NavigationSource);
export const Pen = createAnimatedFallback(PenSource);
export const PhoneMissed = createAnimatedFallback(PhoneMissedSource);
export const PhoneOff = createAnimatedFallback(PhoneOffSource);
export const PlayCircle = createAnimatedFallback(PlayCircleSource);
export const QrCode = createAnimatedFallback(QrCodeSource);
export const ScanLine = createAnimatedFallback(ScanLineSource);
export const ScreenShare = createAnimatedFallback(ScreenShareSource);
export const Shield = createAnimatedFallback(ShieldSource);
export const ShieldAlert = createAnimatedFallback(ShieldAlertSource);
export const ShieldOff = createAnimatedFallback(ShieldOffSource);
export const Smile = createAnimatedFallback(SmileSource);
export const Square = createAnimatedFallback(SquareSource);
export const StickyNote = createAnimatedFallback(StickyNoteSource);
export const StickyIcon = StickyNote;
export const Tablet = createAnimatedFallback(TabletSource);
export const Twitter = createAnimatedFallback(TwitterSource);
export const Unlock = createAnimatedFallback(UnlockSource);
export const UserMinus = createAnimatedFallback(UserMinusSource);
export const UserPlus = createAnimatedFallback(UserPlusSource);
export const Video = createAnimatedFallback(VideoSource);
export const VideoIcon = Video;
export const VideoOff = createAnimatedFallback(VideoOffSource);
export const Wrench = createAnimatedFallback(WrenchSource);
