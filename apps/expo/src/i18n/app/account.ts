/** Signing in, signing out, and deleting an account. */
import type { Catalog } from "./types";

export const accountStrings = {
  "account.signIn.title": {
    en: "Sign in",
    es: "Inicia sesión",
    zh: "登录",
  },
  "account.signIn.why": {
    en: "Reading never needs an account. Writing does, so people know a real person is answering them.",
    es: "Leer nunca requiere una cuenta. Escribir sí, para que la gente sepa que le responde una persona real.",
    zh: "阅读永远不需要账户。发言需要账户，这样大家知道是真人在回应。",
  },
  "account.signIn.discord": {
    en: "Continue with Discord",
    es: "Continuar con Discord",
    zh: "使用 Discord 继续",
  },
  "account.signIn.apple": {
    en: "Sign in with Apple",
    es: "Iniciar sesión con Apple",
    zh: "通过 Apple 登录",
  },
  "account.signIn.close": {
    en: "Close",
    es: "Cerrar",
    zh: "关闭",
  },
  "account.signIn.loading": {
    en: "Checking how you can sign in",
    es: "Comprobando cómo puedes iniciar sesión",
    zh: "正在查看可用的登录方式",
  },
  "account.signIn.working": {
    en: "Signing in",
    es: "Iniciando sesión",
    zh: "正在登录",
  },
  "account.signIn.offline": {
    en: "You're offline. Connect to the internet to sign in.",
    es: "No tienes conexión. Conéctate a internet para iniciar sesión.",
    zh: "你目前处于离线状态。请连接网络后再登录。",
  },
  "account.signIn.unreachable": {
    en: "Billion couldn't be reached. Try again in a moment.",
    es: "No se pudo conectar con Billion. Inténtalo de nuevo en un momento.",
    zh: "无法连接 Billion。请稍后再试。",
  },
  "account.signIn.retry": {
    en: "Try again",
    es: "Intentar de nuevo",
    zh: "重试",
  },
  "account.signIn.none": {
    en: "Sign-in isn't available on this server yet.",
    es: "Todavía no se puede iniciar sesión en este servidor.",
    zh: "此服务器暂不支持登录。",
  },
  "account.signIn.failed": {
    en: "Sign-in didn't work. Try again.",
    es: "No se pudo iniciar sesión. Inténtalo de nuevo.",
    zh: "登录失败。请再试一次。",
  },
  "account.signIn.signedIn": {
    en: "Signed in as {name}",
    es: "Sesión iniciada como {name}",
    zh: "已登录为 {name}",
  },
  "account.devLogin.heading": {
    en: "Test sign-in, this server only",
    es: "Inicio de sesión de prueba, solo en este servidor",
    zh: "测试登录，仅限此服务器",
  },
  "account.devLogin.email": {
    en: "Email",
    es: "Correo electrónico",
    zh: "电子邮箱",
  },
  "account.devLogin.password": {
    en: "Password",
    es: "Contraseña",
    zh: "密码",
  },
  "account.devLogin.submit": {
    en: "Sign in with email",
    es: "Iniciar sesión con correo",
    zh: "用邮箱登录",
  },
  "account.devLogin.hint": {
    en: "A new email makes a new test account. Passwords need 8 characters.",
    es: "Un correo nuevo crea una cuenta de prueba nueva. La contraseña necesita 8 caracteres.",
    zh: "新邮箱会创建新的测试账户。密码至少 8 个字符。",
  },
  "account.devLogin.wrongPassword": {
    en: "That password doesn't match this email.",
    es: "Esa contraseña no corresponde a este correo.",
    zh: "密码与该邮箱不匹配。",
  },
  "account.settings.section": {
    en: "Account",
    es: "Cuenta",
    zh: "账户",
  },
  "account.settings.signIn": {
    en: "Sign in",
    es: "Iniciar sesión",
    zh: "登录",
  },
  "account.settings.signInSub": {
    en: "Only needed to write in debates",
    es: "Solo se necesita para escribir en debates",
    zh: "仅在辩论中发言时需要",
  },
  "account.settings.signInReason": {
    en: "Sign in to write in debates.",
    es: "Inicia sesión para escribir en los debates.",
    zh: "登录后即可在辩论中发言。",
  },
  "account.settings.signOut": {
    en: "Sign out",
    es: "Cerrar sesión",
    zh: "退出登录",
  },
  "account.settings.delete": {
    en: "Delete account",
    es: "Eliminar cuenta",
    zh: "删除账户",
  },
  "account.settings.deleteSub": {
    en: "Removes your account and what you wrote",
    es: "Elimina tu cuenta y lo que escribiste",
    zh: "删除你的账户和你写的内容",
  },
  "account.delete.title": {
    en: "Delete your account?",
    es: "¿Eliminar tu cuenta?",
    zh: "要删除你的账户吗？",
  },
  "account.delete.body": {
    en: "This deletes your account, your debate posts, your reviews, the times you changed your mind, your skills check and your saved items. If someone answered one of your posts, the post stays so their answer still makes sense, but your words and name are removed from it. You can't undo this.",
    es: "Esto elimina tu cuenta, tus publicaciones en debates, tus reseñas, las veces que cambiaste de opinión, tu prueba de habilidades y lo que guardaste. Si alguien respondió a una de tus publicaciones, esa publicación se queda para que su respuesta siga teniendo sentido, pero se borran tus palabras y tu nombre. No se puede deshacer.",
    zh: "这会删除你的账户、你的辩论发言、你的评审、你改变想法的记录、你的技能测试和你收藏的内容。如果有人回复过你的某条发言，这条发言会保留，以便对方的回复仍然通顺，但你的文字和名字会被删除。此操作无法撤销。",
  },
  "account.delete.confirm": {
    en: "Delete",
    es: "Eliminar",
    zh: "删除",
  },
  "account.delete.cancel": {
    en: "Cancel",
    es: "Cancelar",
    zh: "取消",
  },
  "account.delete.reauth": {
    en: "To keep your account safe, sign in again to delete it.",
    es: "Para proteger tu cuenta, vuelve a iniciar sesión para eliminarla.",
    zh: "为了账户安全，请重新登录后再删除。",
  },
  "account.delete.done": {
    en: "Your account is deleted.",
    es: "Tu cuenta se eliminó.",
    zh: "你的账户已删除。",
  },
  "account.delete.failed": {
    en: "Your account wasn't deleted. Check your connection and try again.",
    es: "Tu cuenta no se eliminó. Revisa tu conexión e inténtalo de nuevo.",
    zh: "账户未能删除。请检查网络连接后重试。",
  },
  "account.signOut.failed": {
    en: "Couldn't sign out. Check your connection and try again.",
    es: "No se pudo cerrar sesión. Revisa tu conexión e inténtalo de nuevo.",
    zh: "无法退出登录。请检查网络连接后重试。",
  },
} satisfies Catalog;
