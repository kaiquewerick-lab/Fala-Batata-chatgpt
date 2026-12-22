import { useStore } from "./store";

// Chave = texto em português (idioma base). Textos sem tradução caem para o português.
const EN: Record<string, string> = {
  "Jogar Online": "Play Online", "Jogar Offline": "Play Offline", "Clubes": "Clubs", "Competições": "Competitions", "Loja": "Shop",
  "Inventário": "Inventory", "Perfil": "Profile", "Missões": "Quests", "Configurações": "Settings", "Recompensas": "Rewards",
  "Voltar": "Back", "Sair": "Sign out", "Entrar": "Sign in", "Comprar": "Buy", "Equipar": "Equip", "Equipado": "Equipped", "Visualizar": "Preview",
  "Cancelar": "Cancel", "Confirmar": "Confirm", "Moedas": "Coins", "Gemas": "Gems", "Nível": "Level", "Partida Rápida": "Quick Match",
  "Campeonatos": "Tournaments", "Desafios": "Challenges", "Áudio": "Audio", "Gráficos": "Graphics", "Controles": "Controls", "Câmera": "Camera",
  "Acessibilidade": "Accessibility", "Idioma": "Language", "Volume da música": "Music volume", "Volume dos efeitos": "SFX volume", "Volume da torcida": "Crowd volume",
  "Qualidade gráfica": "Graphics quality", "Sensibilidade": "Sensitivity", "Vibração": "Vibration", "Ofertas do Dia": "Daily Offers", "Ofertas Especiais": "Special Offers",
  "Pacotes": "Bundles", "Itens Limitados": "Limited Items", "Discos": "Discs", "Efeitos de Gol": "Goal Effects", "Trilhas": "Trails", "Acessórios": "Accessories",
  "Animações": "Animations", "Emotes": "Emotes", "Especiais": "Specials", "Passe de Temporada": "Season Pass", "Conquistas": "Achievements", "Diárias": "Daily",
  "Semanais": "Weekly", "Resgatar": "Claim", "Criar sala": "Create room", "Entrar com código": "Join with code", "Busca rápida": "Quick search", "Ranqueada": "Ranked",
  "Iniciar partida": "Start match", "Jogar": "Play", "Continuar": "Continue", "Pausa": "Pause", "Sair da partida": "Leave match", "Amigos": "Friends",
  "Ranking global": "Global ranking", "Regional": "Regional", "Salvar": "Save", "Pré-visualizar": "Preview", "Fundar clube": "Found club", "Convidar": "Invite",
  "Resultado": "Result", "Vitória": "Victory", "Derrota": "Defeat", "Empate": "Draw", "Entrar com Google": "Sign in with Google", "Criar conta": "Create account",
  "Esqueci a senha": "Forgot password", "Jogar como convidado": "Play as guest", "Sincronizar": "Sync", "Editar controles": "Edit controls",
  "Mostrar nomes": "Show names", "Daltonismo": "Colorblind mode", "Alto contraste": "High contrast", "Texto grande": "Large text", "Reduzir movimento": "Reduce motion",
};
const ES: Record<string, string> = {
  "Jogar Online": "Jugar en línea", "Jogar Offline": "Jugar sin conexión", "Clubes": "Clubes", "Competições": "Competiciones", "Loja": "Tienda",
  "Inventário": "Inventario", "Perfil": "Perfil", "Missões": "Misiones", "Configurações": "Ajustes", "Recompensas": "Recompensas",
  "Voltar": "Volver", "Sair": "Salir", "Entrar": "Entrar", "Comprar": "Comprar", "Equipar": "Equipar", "Equipado": "Equipado", "Visualizar": "Vista previa",
  "Cancelar": "Cancelar", "Confirmar": "Confirmar", "Moedas": "Monedas", "Gemas": "Gemas", "Nível": "Nivel", "Partida Rápida": "Partida rápida",
  "Campeonatos": "Campeonatos", "Desafios": "Desafíos", "Áudio": "Audio", "Gráficos": "Gráficos", "Controles": "Controles", "Câmera": "Cámara",
  "Acessibilidade": "Accesibilidad", "Idioma": "Idioma", "Volume da música": "Volumen de música", "Volume dos efeitos": "Volumen de efectos", "Volume da torcida": "Volumen del público",
  "Qualidade gráfica": "Calidad gráfica", "Sensibilidade": "Sensibilidad", "Vibração": "Vibración", "Ofertas do Dia": "Ofertas del día", "Ofertas Especiais": "Ofertas especiales",
  "Pacotes": "Paquetes", "Itens Limitados": "Artículos limitados", "Discos": "Discos", "Efeitos de Gol": "Efectos de gol", "Trilhas": "Estelas", "Acessórios": "Accesorios",
  "Animações": "Animaciones", "Emotes": "Emotes", "Especiais": "Especiales", "Passe de Temporada": "Pase de temporada", "Conquistas": "Logros", "Diárias": "Diarias",
  "Semanais": "Semanales", "Resgatar": "Reclamar", "Criar sala": "Crear sala", "Entrar com código": "Entrar con código", "Busca rápida": "Búsqueda rápida", "Ranqueada": "Clasificatoria",
  "Iniciar partida": "Iniciar partida", "Jogar": "Jugar", "Continuar": "Continuar", "Pausa": "Pausa", "Sair da partida": "Salir de la partida", "Amigos": "Amigos",
  "Ranking global": "Ranking global", "Regional": "Regional", "Salvar": "Guardar", "Pré-visualizar": "Vista previa", "Fundar clube": "Fundar club", "Convidar": "Invitar",
  "Resultado": "Resultado", "Vitória": "Victoria", "Derrota": "Derrota", "Empate": "Empate", "Entrar com Google": "Entrar con Google", "Criar conta": "Crear cuenta",
  "Esqueci a senha": "Olvidé mi contraseña", "Jogar como convidado": "Jugar como invitado", "Sincronizar": "Sincronizar", "Editar controles": "Editar controles",
  "Mostrar nomes": "Mostrar nombres", "Daltonismo": "Daltonismo", "Alto contraste": "Alto contraste", "Texto grande": "Texto grande", "Reduzir movimento": "Reducir movimiento",
};
const DICT = { pt: {} as Record<string, string>, en: EN, es: ES };
export function tr(lang: "pt" | "en" | "es", s: string) { return DICT[lang][s] ?? s; }
export function useT() {
  const lang = useStore((s) => s.settings.lang);
  return (s: string) => tr(lang, s);
}
