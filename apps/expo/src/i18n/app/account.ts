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
  "account.signIn.passkey": {
    en: "Continue with a passkey",
    es: "Continuar con una llave de acceso",
    zh: "使用通行密钥继续",
  },
  "account.signIn.passkeyExplain": {
    en: "Face ID or Touch ID. No password.",
    es: "Face ID o Touch ID. Sin contraseña.",
    zh: "用面容 ID 或触控 ID，无需密码。",
  },
  "account.signIn.create": {
    en: "New here? Create an account",
    es: "¿Eres nuevo? Crea una cuenta",
    zh: "第一次来？创建账户",
  },
  "account.signIn.heroYes": {
    en: "Yes, and here’s why.",
    es: "Sí, y te digo por qué.",
    zh: "赞成，理由是这样。",
  },
  "account.signIn.heroNo": {
    en: "No. Show me the proof.",
    es: "No. Muéstrame la prueba.",
    zh: "反对。拿出证据。",
  },
  "account.signIn.heroYou": {
    en: "Your turn…",
    es: "Tu turno…",
    zh: "轮到你了……",
  },
  "account.create.title": {
    en: "Create an account",
    es: "Crear una cuenta",
    zh: "创建账户",
  },
  "account.create.nameLabel": {
    en: "Your name in debates",
    es: "Tu nombre en los debates",
    zh: "你在辩论中的名字",
  },
  "account.create.nameHint": {
    en: "Debates show your first name and the first letter of your last name, like Priya S.",
    es: "Los debates muestran tu nombre y la inicial de tu apellido, como Priya S.",
    zh: "辩论中会显示你的名字和姓氏的首字母，例如 Priya S.",
  },
  "account.create.passkeyNote": {
    en: "Next, your iPhone makes a passkey for Billion and saves it with your passwords. You'll sign in with Face ID or Touch ID.",
    es: "Después, tu iPhone crea una llave de acceso para Billion y la guarda con tus contraseñas. Iniciarás sesión con Face ID o Touch ID.",
    zh: "接下来，你的 iPhone 会为 Billion 创建通行密钥，并和你的密码保存在一起。之后用面容 ID 或触控 ID 登录。",
  },
  "account.create.submit": {
    en: "Create account with a passkey",
    es: "Crear cuenta con una llave de acceso",
    zh: "用通行密钥创建账户",
  },
  "account.create.back": {
    en: "Back to sign in",
    es: "Volver a iniciar sesión",
    zh: "返回登录",
  },
  "account.passkey.unsupported": {
    en: "This device can't use passkeys. Update iOS, or choose another way to sign in.",
    es: "Este dispositivo no puede usar llaves de acceso. Actualiza iOS o elige otra forma de iniciar sesión.",
    zh: "此设备无法使用通行密钥。请更新 iOS，或选择其他登录方式。",
  },
  "account.passkey.noPasskey": {
    en: "Billion doesn't know a passkey on this device. Create an account, or choose another way to sign in.",
    es: "Billion no reconoce ninguna llave de acceso en este dispositivo. Crea una cuenta o elige otra forma de iniciar sesión.",
    zh: "Billion 无法识别此设备上的通行密钥。请创建账户，或选择其他登录方式。",
  },
  "account.passkey.alreadyAdded": {
    en: "This device already has a passkey for your account.",
    es: "Este dispositivo ya tiene una llave de acceso para tu cuenta.",
    zh: "此设备上已有你账户的通行密钥。",
  },
  "account.passkey.tooMany": {
    en: "Too many tries from this network. Wait a few minutes, then try again.",
    es: "Demasiados intentos desde esta red. Espera unos minutos y vuelve a intentarlo.",
    zh: "此网络尝试次数过多。请等几分钟再试。",
  },
  "account.passkey.lastMethod": {
    en: "This passkey is your only way to sign in, so it can't be removed.",
    es: "Esta llave de acceso es tu única forma de iniciar sesión, así que no se puede quitar.",
    zh: "这个通行密钥是你唯一的登录方式，所以不能移除。",
  },
  "account.passkey.reauth": {
    en: "To keep your account safe, sign in again to add a passkey.",
    es: "Para proteger tu cuenta, vuelve a iniciar sesión para añadir una llave de acceso.",
    zh: "为了账户安全，请重新登录后再添加通行密钥。",
  },
  "account.passkeys.title": {
    en: "Passkeys",
    es: "Llaves de acceso",
    zh: "通行密钥",
  },
  "account.passkeys.rowSub": {
    en: "Sign in with Face ID or Touch ID",
    es: "Inicia sesión con Face ID o Touch ID",
    zh: "用面容 ID 或触控 ID 登录",
  },
  "account.passkeys.intro": {
    en: "A passkey lets you sign in with Face ID or Touch ID instead of a password. Your iPhone keeps it, and iCloud Keychain can share it with your other Apple devices.",
    es: "Una llave de acceso te permite iniciar sesión con Face ID o Touch ID en lugar de una contraseña. Tu iPhone la guarda, y el llavero de iCloud puede compartirla con tus otros dispositivos Apple.",
    zh: "通行密钥让你用面容 ID 或触控 ID 代替密码登录。它保存在你的 iPhone 上，iCloud 钥匙串可以把它同步到你的其他 Apple 设备。",
  },
  "account.passkeys.add": {
    en: "Add a passkey",
    es: "Añadir una llave de acceso",
    zh: "添加通行密钥",
  },
  "account.passkeys.added": {
    en: "Passkey added.",
    es: "Llave de acceso añadida.",
    zh: "已添加通行密钥。",
  },
  "account.passkeys.unnamed": {
    en: "Passkey",
    es: "Llave de acceso",
    zh: "通行密钥",
  },
  "account.passkeys.addedOn": {
    en: "Added {date}",
    es: "Añadida el {date}",
    zh: "添加于 {date}",
  },
  "account.passkeys.remove": {
    en: "Remove",
    es: "Quitar",
    zh: "移除",
  },
  "account.passkeys.removeA11y": {
    en: "Remove passkey {name}",
    es: "Quitar la llave de acceso {name}",
    zh: "移除通行密钥 {name}",
  },
  "account.passkeys.removeTitle": {
    en: "Remove this passkey?",
    es: "¿Quitar esta llave de acceso?",
    zh: "要移除这个通行密钥吗？",
  },
  "account.passkeys.removeBody": {
    en: "You won't be able to sign in to Billion with it. Your iPhone keeps a copy in Passwords until you delete it there.",
    es: "Ya no podrás iniciar sesión en Billion con ella. Tu iPhone guarda una copia en Contraseñas hasta que la borres allí.",
    zh: "你将无法再用它登录 Billion。你的 iPhone 会在“密码”中保留一份，直到你在那里删除。",
  },
  "account.passkeys.removed": {
    en: "Passkey removed.",
    es: "Llave de acceso quitada.",
    zh: "已移除通行密钥。",
  },
  "account.passkeys.empty": {
    en: "No passkeys yet. Add one to sign in with Face ID or Touch ID.",
    es: "Todavía no hay llaves de acceso. Añade una para iniciar sesión con Face ID o Touch ID.",
    zh: "还没有通行密钥。添加一个，就能用面容 ID 或触控 ID 登录。",
  },
  "account.passkeys.loadFailed": {
    en: "Couldn't load your passkeys. Check your connection and try again.",
    es: "No se pudieron cargar tus llaves de acceso. Revisa tu conexión e inténtalo de nuevo.",
    zh: "无法加载你的通行密钥。请检查网络连接后重试。",
  },
  "account.passkeys.unavailable": {
    en: "Passkeys aren't available on this device.",
    es: "Las llaves de acceso no están disponibles en este dispositivo.",
    zh: "此设备不支持通行密钥。",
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
  "account.signIn.useEmail": {
    en: "Lost your passkey? Use your email",
    es: "¿Perdiste tu llave de acceso? Usa tu correo",
    zh: "通行密钥丢了？用邮箱登录",
  },
  "account.signIn.withEmail": {
    en: "Sign in with your email",
    es: "Inicia sesión con tu correo",
    zh: "用邮箱登录",
  },
  "account.email.recommended": {
    en: "Recommended for recovery",
    es: "Recomendado para recuperar tu cuenta",
    zh: "建议添加，用于找回账户",
  },
  "account.email.addTitle": {
    en: "Add an email",
    es: "Añade un correo",
    zh: "添加邮箱",
  },
  "account.email.addWhy": {
    en: "If you lose this phone, your passkey goes with it. An email lets you get back in.",
    es: "Si pierdes este teléfono, pierdes también tu llave de acceso. Con un correo puedes volver a entrar.",
    zh: "如果手机丢了，通行密钥也会跟着丢失。有了邮箱，你还能重新登录。",
  },
  "account.email.private": {
    en: "We only use it to help you get back in. No one else ever sees it.",
    es: "Solo lo usamos para ayudarte a volver a entrar. Nadie más lo ve.",
    zh: "我们只用它帮你重新登录，其他人永远看不到。",
  },
  "account.email.label": {
    en: "Email",
    es: "Correo electrónico",
    zh: "电子邮箱",
  },
  "account.email.send": {
    en: "Send a code",
    es: "Enviar un código",
    zh: "发送验证码",
  },
  "account.email.skip": {
    en: "Skip for now",
    es: "Omitir por ahora",
    zh: "暂时跳过",
  },
  "account.email.codeLabel": {
    en: "6-digit code",
    es: "Código de 6 dígitos",
    zh: "6 位验证码",
  },
  "account.email.codeSent": {
    en: "We sent a code to {email}. It works for 10 minutes.",
    es: "Enviamos un código a {email}. Sirve durante 10 minutos.",
    zh: "我们已向 {email} 发送验证码，10 分钟内有效。",
  },
  "account.email.codeSentRecover": {
    en: "If {email} is on a Billion account, a code is on its way. It works for 10 minutes.",
    es: "Si {email} está en una cuenta de Billion, te llegará un código. Sirve durante 10 minutos.",
    zh: "如果 {email} 绑定了 Billion 账户，验证码很快就会送达，10 分钟内有效。",
  },
  "account.email.noCode": {
    en: "No code? Check your spam folder. An email that's already on another account gets no code.",
    es: "¿No llega? Revisa tu carpeta de spam. Un correo que ya está en otra cuenta no recibe código.",
    zh: "没收到？请查看垃圾邮件。已绑定其他账户的邮箱不会收到验证码。",
  },
  "account.email.confirm": {
    en: "Add this email",
    es: "Añadir este correo",
    zh: "添加这个邮箱",
  },
  "account.email.signIn": {
    en: "Sign in",
    es: "Iniciar sesión",
    zh: "登录",
  },
  "account.email.otherEmail": {
    en: "Use a different email",
    es: "Usar otro correo",
    zh: "换一个邮箱",
  },
  "account.email.resend": {
    en: "Send a new code",
    es: "Enviar un código nuevo",
    zh: "重新发送验证码",
  },
  "account.email.resent": {
    en: "New code sent.",
    es: "Código nuevo enviado.",
    zh: "新验证码已发送。",
  },
  "account.email.added": {
    en: "Email added. You can use it to get back in.",
    es: "Correo añadido. Puedes usarlo para volver a entrar.",
    zh: "邮箱已添加，可用于重新登录。",
  },
  "account.email.invalid": {
    en: "That doesn't look like an email address.",
    es: "Eso no parece un correo electrónico.",
    zh: "这看起来不是有效的邮箱地址。",
  },
  "account.email.wrongCode": {
    en: "That code didn't work. Check it, or send a new one.",
    es: "Ese código no funcionó. Revísalo o pide uno nuevo.",
    zh: "验证码无效。请检查，或重新发送。",
  },
  "account.email.tooMany": {
    en: "Too many codes for now. Try again in an hour.",
    es: "Demasiados códigos por ahora. Inténtalo de nuevo en una hora.",
    zh: "验证码请求过多，请一小时后再试。",
  },
  "account.email.reauth": {
    en: "Sign in again to add an email.",
    es: "Vuelve a iniciar sesión para añadir un correo.",
    zh: "请重新登录后再添加邮箱。",
  },
  "account.email.recoverTitle": {
    en: "Use your email",
    es: "Usa tu correo",
    zh: "使用邮箱登录",
  },
  "account.email.recoverWhy": {
    en: "Enter the email you added to your account. We'll send a code to sign you in.",
    es: "Escribe el correo que añadiste a tu cuenta. Te enviaremos un código para entrar.",
    zh: "输入你添加到账户的邮箱，我们会发送验证码帮你登录。",
  },
  "account.newPasskey.title": {
    en: "You're signed in",
    es: "Ya iniciaste sesión",
    zh: "你已登录",
  },
  "account.newPasskey.why": {
    en: "Add a passkey on this phone so next time Face ID or Touch ID is all you need.",
    es: "Añade una llave de acceso en este teléfono para que la próxima vez solo necesites Face ID o Touch ID.",
    zh: "在这部手机上添加通行密钥，下次用面容 ID 或触控 ID 就能登录。",
  },
  "account.newPasskey.add": {
    en: "Add a passkey",
    es: "Añadir una llave de acceso",
    zh: "添加通行密钥",
  },
  "account.newPasskey.later": {
    en: "Not now",
    es: "Ahora no",
    zh: "以后再说",
  },
  "account.newPasskey.failed": {
    en: "Couldn't add a passkey. You're still signed in, and you can add one later in Settings › Passkeys.",
    es: "No se pudo añadir una llave de acceso. Sigues con la sesión iniciada y puedes añadirla luego en Ajustes › Llaves de acceso.",
    zh: "无法添加通行密钥。你仍处于登录状态，之后可以在“设置 › 通行密钥”中添加。",
  },
  "account.recoveryEmail.title": {
    en: "Recovery email",
    es: "Correo de recuperación",
    zh: "找回邮箱",
  },
  "account.recoveryEmail.current": {
    en: "Your recovery email",
    es: "Tu correo de recuperación",
    zh: "你的找回邮箱",
  },
  "account.recoveryEmail.change": {
    en: "Change recovery email",
    es: "Cambiar correo de recuperación",
    zh: "更换找回邮箱",
  },
  "account.recoveryEmail.none": {
    en: "No email yet. Without one, losing your passkey means losing your account.",
    es: "Aún no hay correo. Sin uno, si pierdes tu llave de acceso pierdes tu cuenta.",
    zh: "还没有邮箱。没有邮箱的话，通行密钥丢了，账户也就找不回了。",
  },
  "account.recoveryEmail.notAdded": {
    en: "Not added yet. Recommended for recovery.",
    es: "Aún no lo añadiste. Recomendado para recuperar tu cuenta.",
    zh: "尚未添加。建议添加，用于找回账户。",
  },
  "account.email.later": {
    en: "You can add one later in Settings › Account.",
    es: "Puedes añadirlo luego en Ajustes › Cuenta.",
    zh: "之后可以在“设置 › 账户”中添加。",
  },
  "account.email.noCodeRecover": {
    en: "No code? Check your spam folder. A code only comes if you added this email to your account before.",
    es: "¿No llega? Revisa tu carpeta de spam. Solo llega un código si antes añadiste este correo a tu cuenta.",
    zh: "没收到？请查看垃圾邮件。只有之前添加到账户的邮箱才会收到验证码。",
  },
} satisfies Catalog;
