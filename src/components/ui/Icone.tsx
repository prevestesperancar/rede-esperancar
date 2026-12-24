import {
  LayoutDashboard, GraduationCap, School, Users, BookOpen, MessageSquare, Puzzle, PenLine,
  CalendarDays, Megaphone, ClipboardList, CircleHelp, Palette, Image as ImagemIcone, BarChart3,
  FolderOpen, FileText, HardDrive, Camera, KeyRound, Presentation, Bell, Settings, LogOut, UserRound, Award, CalendarCheck,
  type LucideIcon,
} from "lucide-react";

// Ícones do portal, por chave (sem emojis).
export const ICONES: Record<string, LucideIcon> = {
  home: LayoutDashboard,
  estudantes: GraduationCap,
  turmas: School,
  professores: Users,
  materiais: BookOpen,
  historias: MessageSquare,
  monitorias: Puzzle,
  redacao: PenLine,
  eventos: CalendarDays,
  avisos: Megaphone,
  simulados: ClipboardList,
  questoes: CircleHelp,
  identidade: Palette,
  artes: ImagemIcone,
  frequencia: BarChart3,
  formularios: FolderOpen,
  inscricoes: FileText,
  usuarios: KeyRound,
  drive: HardDrive,
  certificados: Award,
  vestibular: CalendarCheck,
  presenca: Camera,
  apresentacao: Presentation,
  notificacoes: Bell,
  config: Settings,
  sair: LogOut,
  perfil: UserRound,
};

export function Icone({ nome, className = "" }: { nome: string; className?: string }) {
  const Comp = ICONES[nome];
  if (!Comp) return null;
  return <Comp className={className} aria-hidden="true" strokeWidth={2} />;
}
