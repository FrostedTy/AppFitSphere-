import {PlanEditor,Btn,s} from "./src/components/PlanEditor";
import { unfinished } from "./src/utils/unsent";
import {Execution,fromPlan} from "./src/components/Execution";
import {TrainingProfile,profileLines,profileState} from "./src/components/TrainingProfile";
import {SafeAreaProvider,SafeAreaView} from "react-native-safe-area-context";
import {Activity, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import {
  ActivityIndicator, Alert, BackHandler,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
  type TextInputProps
} from "react-native";
import { MyData } from "./src/components/MyData";
import { AccountExit, eraseDevice } from "./src/components/AccountExit";
import { deleteAccount, getCurrentUser, login, register } from "./src/services/auth";
import { syncReminders } from "./src/services/reminders";
import {connect,notify} from "./src/services/training";
import { sessions } from "./src/services/api";
import { ApiError } from "./src/services/session";
import { NutritionScreen } from "./src/screens/NutritionScreen";
import { PantryScreen } from "./src/screens/PantryScreen";
import { ShoppingScreen } from "./src/screens/ShoppingScreen";
import { RecipesScreen } from "./src/screens/RecipesScreen";
import { MenuScreen } from "./src/screens/MenuScreen";
import { BodyScreen } from "./src/screens/BodyScreen";
import { SleepScreen } from "./src/screens/SleepScreen";
import { CheckInScreen } from "./src/screens/CheckInScreen";
import { RecoveryHistoryScreen } from "./src/screens/RecoveryHistoryScreen";
import { TodayScreen } from "./src/screens/TodayScreen";
import { AskScreen } from "./src/screens/AskScreen";
import { LearnScreen } from "./src/screens/LearnScreen";
import { fromPanel, ownsBack, parentOf, tabOf, type Screen } from "./src/utils/navigation";
import { ProgressScreen } from "./src/screens/ProgressScreen";
import { WorkoutsScreen } from "./src/screens/WorkoutsScreen";
import { DashboardScreen } from "./src/screens/DashboardScreen";
import { RemindersScreen } from "./src/screens/RemindersScreen";
import type { AuthResponse, AuthUser } from "./src/types/auth";

import {colors as C} from "./src/theme";

type AuthMode = "login" | "register";

function utf8ByteLength(value: string) {
  let bytes = 0;
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x7f) bytes += 1;
    else if (code <= 0x7ff) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff && index + 1 < value.length) {
      const next = value.charCodeAt(index + 1);
      if (next >= 0xdc00 && next <= 0xdfff) {
        bytes += 4;
        index += 1;
      } else bytes += 3;
    } else bytes += 3;
  }
  return bytes;
}

type FieldProps = TextInputProps & {
  label: string;
  value: string;
  onChangeText: (value: string) => void;
  rightAction?: ReactNode;
};

export default function App() { return <SafeAreaProvider><SafeAreaView style={{flex:1,backgroundColor:C.background}}><Root/></SafeAreaView></SafeAreaProvider> }
function Root() {
  const [mode, setMode] = useState<AuthMode>("login");
  const [session, setSession] = useState<{ token: string; user: AuthUser } | null>(null);
  const [activeScreen, setActiveScreen] = useState<Screen>("dashboard");
  const [viaPanel, setViaPanel] = useState(false);
  const openScreen = (next: Screen) => {
    setViaPanel(fromPanel(activeScreen, next, viaPanel));
    setActiveScreen(next);
  };
  const [checkingSession, setCheckingSession] = useState(true);

  const training=useMemo(()=>session?connect(session.user.id,session.token):null,[session]);
  useEffect(()=>training?.watch(),[training]);
  const lastTraining=useRef(training),leaving=useRef(false),confirmed=useRef(false);
  if(training)lastTraining.current=training;
  const [notice,setNotice]=useState("");
  const [orphan,setOrphan]=useState<ReturnType<typeof connect>|null>(null);
  const [retry, setRetry] = useState(0);
  const [restoreError,setRestoreError] = useState("");
  useEffect(() => {
    sessions.onExpired((code,user)=>{
      void notify().catch(()=>{});
      if(code==="ACCOUNT_DELETED"){
        confirmed.current=true;
        // Deleted on another device, or a deletion whose response never arrived here.
        if(!leaving.current&&user)setOrphan(lastTraining.current?.owner===user.id?lastTraining.current:connect(user.id,""));
      }
      setSession(null);setActiveScreen("dashboard");
    });
    return () => sessions.onExpired(()=>{});
  },[]);
  useEffect(() => {
    let active = true;
    async function restoreSession() {
      try {
        const token = await sessions.restore();
        if (!token) {
          if (active) void notify().catch(() => {});
          return;
        }
        const cached=sessions.cachedUser();
        if(cached && active){setSession({token,user:cached});return}
        const { user } = await getCurrentUser(token);
        if (active) setSession({ token, user });
      } catch (error) {
        if (active && !(error instanceof ApiError && error.status === 401))
          setRestoreError("Não foi possível restaurar a sessão. Verifique a conexão.");
      } finally {
        if (active) setCheckingSession(false);
      }
    }
    void restoreSession();
    return () => { active = false; };
  }, [retry]);

  const handleAuthenticated = async (response: AuthResponse) => {
    await sessions.login(response.accessToken,response.refreshToken,response.user);
    setNotice("");
    setSession({ token: response.accessToken, user: response.user });
    setActiveScreen("dashboard");
  };

  const handleLogout = async () => {
    if(training && unfinished(training)){
      const warning="Há treinos, medidas, refeições, água, metas, itens em casa, compras, receitas, semana planejada, sono, check-ins ou perfil em andamento ou sem confirmação de envio. Os dados ficarão neste aparelho e só poderão sincronizar quando você voltar à mesma conta.";
      const leave=Platform.OS==="web"?window.confirm(warning+" Sair mesmo assim?"):await new Promise<boolean>(resolve=>Alert.alert("Sair com dados locais?",warning,[{text:"Continuar na conta",onPress:()=>resolve(false)},{text:"Sair e preservar",onPress:()=>resolve(true)}]));
      if(!leave)return;
    }
    await notify().catch(()=>{});
    await sessions.logout().catch(() => Alert.alert("Saída","Não foi possível confirmar a saída completa. Verifique a conexão."));
    setSession(null);
    setActiveScreen("dashboard");
    setMode("login");
  };

  // Leaves the screens first, so nothing on them keeps using what is being erased.
  async function erase(db:ReturnType<typeof connect>,done:string) {
    setSession(null);
    setActiveScreen("dashboard");
    setMode("login");
    const complete=await eraseDevice(db);
    setNotice(done+(complete?"":" Uma parte dos dados deste aparelho não pôde ser apagada. Para removê-la, limpe os dados do Fit Sphere nas configurações do Android ou desinstale o app."));
  }
  const handleDelete = async (password:string) => {
    if(!session||!training||leaving.current)return;
    leaving.current=true;
    confirmed.current=false;
    try {
      try { await deleteAccount(session.token,password); }
      catch(error) {
        // A background request may have received the confirmation before this one.
        if(!confirmed.current) {
          if(error instanceof ApiError&&error.status===401)
            setNotice("Sua sessão terminou e a conta não foi excluída. Entre novamente para excluir.");
          throw error;
        }
      }
      await sessions.forget().catch(()=>{});
      await erase(training,"Conta excluída.");
    } finally { leaving.current=false; }
  };
  const handleEraseDevice = async () => {
    if(!training||leaving.current)return;
    leaving.current=true;
    try {
      // Without internet the server learns later; erasing here must not wait for it.
      void sessions.logout().catch(()=>{});
      await erase(training,"Você saiu e os dados deste aparelho foram apagados. Sua conta continua existindo.");
    } finally { leaving.current=false; }
  };

  useEffect(() => {
    if (!checkingSession && !restoreError)
      void syncReminders(session?.user.id).catch(()=>Alert.alert("Lembretes","Confira os agendamentos do aparelho."));
  },[session?.user.id,checkingSession,restoreError]);

  useEffect(() => {
    if (!session || activeScreen === "dashboard" || ownsBack(activeScreen)) return;
    const handler=BackHandler.addEventListener("hardwareBackPress",()=>{
      openScreen(parentOf(activeScreen,viaPanel));
      return true;
    });
    return ()=>handler.remove();
  },[activeScreen,viaPanel,session]);
  if (checkingSession) return <LoadingScreen />;
  if (restoreError) return <View style={styles.loadingScreen}>
    <Text style={{color:C.text}}>{restoreError}</Text>
    <Pressable onPress={()=>{setCheckingSession(true);setRestoreError("");setRetry(n=>n+1);}}>
      <Text style={{color:C.green,padding:16}}>Tentar novamente</Text>
    </Pressable>
    <Pressable onPress={()=>{setRestoreError("");void handleLogout();}}>
      <Text style={{color:C.muted,padding:16}}>Sair da conta</Text>
    </Pressable>
  </View>;
  if (orphan) return <DeletedAccount keep={()=>setOrphan(null)} erase={async()=>{await erase(orphan,"Os dados deste aparelho foram apagados.");setOrphan(null);}}/>;
  if (session && training) return <Member remove={handleDelete} eraseLocal={handleEraseDevice} key={session.user.id} token={session.token} user={session.user} training={training} screen={activeScreen} viaPanel={viaPanel} go={openScreen} logout={handleLogout}/>;
  return <AuthScreen notice={notice} mode={mode} onModeChange={setMode} onAuthenticated={handleAuthenticated} />;
}


function DeletedAccount({keep,erase}:{keep:()=>void;erase:()=>Promise<void>}) {
  const [busy,lock]=useState(false);
  return <ScrollView contentContainerStyle={s.body}><Text style={s.tag}>FIT SPHERE</Text><Text accessibilityRole="header" style={s.title}>Esta conta foi excluída</Text>
  <Text style={s.text}>Ainda há dados dela neste aparelho, como treinos e fotos corporais. Eles não podem mais ser enviados nem abertos no app.</Text>
  <Btn t={busy?"Apagando…":"Apagar deste aparelho"} on off={busy} go={()=>{lock(true);void erase();}}/>
  <Btn t="Manter por enquanto" off={busy} go={keep}/>
  <Text style={s.muted}>Se mantiver, só será possível removê-los limpando os dados do app ou desinstalando.</Text></ScrollView>;
}

const tabs = [["dashboard","Início","⌂"],["workouts","Treinos","↔"],["nutrition","Nutrição","◒"],["progress","Evolução","↗"],["profile","Perfil","◎"]] as const;
function Member({token,user,training,screen,viaPanel,go,logout,remove,eraseLocal}:{viaPanel:boolean;remove:(password:string)=>Promise<void>;eraseLocal:()=>Promise<void>;token:string;user:AuthUser;training:ReturnType<typeof connect>;screen:Screen;go:(s:Screen)=>void;logout:()=>void}) {
 const [visited,visit]=useState<Screen[]>([screen]);
 useEffect(()=>{visit(v=>v.includes(screen)?v:[...v,screen])},[screen]);
 const home=()=>go("dashboard");
 const up=()=>go(parentOf(screen,viaPanel));
 function render(name:Screen) {
  switch(name){
    case "dashboard":return <DashboardScreen token={token} user={user} training={training} onOpenNutrition={()=>go("nutrition")} onOpenWorkouts={()=>go("workouts")} onOpenReminders={()=>go("reminders")} onProgress={()=>go("progress")} onCheckIn={()=>go("checkin")} onPanel={()=>go("panel")} onLearn={()=>go("learn")} onAsk={()=>go("ask")} onLogout={()=>go("profile")}/>;
    case "panel":return <TodayScreen token={token} db={training} back={home} go={go}/>;
    case "ask":return <AskScreen db={training} back={home} go={go}/>;
    case "learn":return <LearnScreen db={training} back={home} go={go}/>;
    case "workouts":return <WorkoutsScreen token={token} training={training} onBack={up} reminders={()=>go("reminders")}/>;
    case "nutrition":return <NutritionScreen token={token} db={training} onBack={up} pantry={()=>go("pantry")} shopping={()=>go("shopping")} recipes={()=>go("recipes")} menu={()=>go("menu")}/>;
    case "pantry":return <PantryScreen db={training} back={up}/>;
    case "shopping":return <ShoppingScreen db={training} back={up}/>;
    case "recipes":return <RecipesScreen db={training} back={up}/>;
    case "menu":return <MenuScreen db={training} back={up}/>;
    case "progress":return <ProgressScreen token={token} db={training} back={home} body={()=>go("body")} sleep={()=>go("sleep")}/>;
    case "body":return <BodyScreen db={training} back={()=>go("progress")}/>;
    case "sleep":return <SleepScreen db={training} back={up} checkIn={()=>go("checkin")} history={()=>go("recovery")}/>;
    case "checkin":return <CheckInScreen db={training} back={up} sleep={()=>go("sleep")} history={()=>go("recovery")}/>;
    case "recovery":return <RecoveryHistoryScreen token={token} db={training} back={up} sleep={()=>go("sleep")} checkIn={()=>go("checkin")}/>;
    case "reminders":return <RemindersScreen userId={user.id} onBack={()=>go("profile")}/>;
    case "profile":return <Profile user={user} token={token} db={training} logout={logout} remove={remove} eraseLocal={eraseLocal} reminders={()=>go("reminders")} body={()=>go("body")}/>;
  }
 }
 const active=tabOf(screen);
 return <View style={{flex:1,backgroundColor:C.background}}>
 {Array.from(new Set([...visited,screen])).map(n=><Activity key={n} mode={screen===n?"visible":"hidden"}><View style={{flex:1}}>{render(n)}</View></Activity>)}
 <View style={{flexDirection:"row",backgroundColor:C.surface,borderTopWidth:1,borderColor:C.border}}>
 {tabs.map(([id,label,icon])=><Pressable key={id} accessibilityRole="tab" accessibilityLabel={label} accessibilityState={{selected:active===id}} style={{flex:1,minHeight:52,alignItems:"center",justifyContent:"center",paddingVertical:3}} onPress={()=>go(id)}><Text style={{color:active===id?C.green:C.muted,fontSize:19}}>{icon}</Text><Text style={{color:active===id?C.text:C.muted,fontSize:12,fontWeight:active===id?"800":"500"}}>{label}</Text></Pressable>)}
 </View></View>
}
function Profile({user,token,db,logout,reminders,body,remove,eraseLocal}:{remove:(password:string)=>Promise<void>;eraseLocal:()=>Promise<void>;user:AuthUser;token:string;db:ReturnType<typeof connect>;logout:()=>void;reminders:()=>void;body:()=>void}){
 const [prefs,show]=useState(false),[run,open]=useState<string>(),[editing,edit]=useState(false),[exit,leave]=useState<"device"|"account">(),[,refresh]=useState(0);
 useEffect(()=>db.listen(()=>refresh(n=>n+1)),[db]);
 useEffect(()=>{void db.profile.refresh()},[db]);
 const lines=profileLines(db.profile.read().value),state=profileState(db);
 return <ScrollView contentContainerStyle={s.body}><Text style={s.tag}>FIT SPHERE</Text><Text style={s.title}>Perfil</Text><Text style={s.h}>{user.name}</Text><Text style={s.muted}>{user.email}</Text>
 <View style={s.card}><Text style={s.tag}>PERFIL DE TREINO</Text>
 {lines.length?lines.map(x=><Text key={x} style={s.text}>{x}</Text>):<Text style={s.muted}>Conte seu objetivo, sua rotina e seus equipamentos.</Text>}
 {!!state&&<Text style={{color:C.orange}}>{state}</Text>}
 <Btn t={lines.length?"Editar perfil de treino":"Criar perfil de treino"} on={!lines.length} go={()=>edit(true)}/></View>
 {editing&&<TrainingProfile db={db} close={()=>edit(false)}/>}
 <Btn t="Preferências de treinamento" go={()=>show(true)}/><Btn t="Lembretes" go={reminders}/><Btn t="Fit Sphere Body" go={body}/>
 <Text style={s.muted}>{db.status()||"Dados locais desta conta"}</Text>
 <Btn t="Dados offline e sincronização" go={()=>open("")}/>
 <MyData db={db} token={token}/>
 <Btn t="Sair da conta" go={logout}/>
 <Btn t="Sair e apagar dados deste aparelho" go={()=>leave("device")}/>
 <Btn t="Excluir minha conta" danger go={()=>leave("account")}/>
 {exit&&<AccountExit kind={exit} email={user.email} db={db} close={()=>leave(undefined)} go={exit==="account"?remove:eraseLocal}/>}
 {prefs&&<PlanEditor training={db} token={token} preferencesFirst close={()=>show(false)} start={(p,w)=>{const row=db.list().find(x=>!x.run.ended)??db.record(fromPlan(p,w));show(false);open(row.run.id)}}/>}
 {run!==undefined&&<Execution training={db} token={token} initial={run||undefined} online={[]} close={()=>open(undefined)}/>}</ScrollView>
}

function LoadingScreen() {
  return (
    <View style={styles.loadingScreen}>
      <StatusBar barStyle="light-content" backgroundColor={C.background} />
      <BrandMark size="large" />
      <ActivityIndicator color={C.green} style={{ marginTop: 20 }} />
    </View>
  );
}

function AuthScreen({
  notice,
  mode,
  onModeChange,
  onAuthenticated
}: {
  notice: string;
  mode: AuthMode;
  onModeChange: (mode: AuthMode) => void;
  onAuthenticated: (response: AuthResponse) => Promise<void>;
}) {
  const isRegister = mode === "register";
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const emailLooksValid = useMemo(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()), [email]);

  const switchMode = (nextMode: AuthMode) => {
    setErrorMessage("");
    setPassword("");
    setConfirmation("");
    onModeChange(nextMode);
  };

  const handleSubmit = async () => {
    setErrorMessage("");
    if (isRegister && !name.trim()) return setErrorMessage("Informe seu nome para criar a conta.");
    if (!emailLooksValid) return setErrorMessage("Digite um e-mail válido.");
    if (password.length < 8) return setErrorMessage("A senha precisa ter pelo menos 8 caracteres.");
    const passwordBytes = utf8ByteLength(password);
    if (passwordBytes > 72) return setErrorMessage("A senha pode ter no máximo 72 bytes em UTF-8.");
    if (isRegister && password !== confirmation) return setErrorMessage("As senhas não coincidem.");

    setSubmitting(true);
    try {
      const response = isRegister
        ? await register({ name: name.trim(), email: email.trim().toLowerCase(), password })
        : await login({ email: email.trim().toLowerCase(), password });
      await onAuthenticated(response);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "Não foi possível autenticar. Tente novamente.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.safeArea}>
      <StatusBar barStyle="light-content" backgroundColor={C.background} />
      <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.topLine}>
            <Brand />
            <View style={styles.topBadge}>
              <View style={styles.badgeDot} />
              <Text style={styles.topBadgeText} numberOfLines={1}>SEU RITMO. SUA EVOLUÇÃO.</Text>
            </View>
          </View>

          <View style={styles.hero}>
            <Text style={styles.eyebrow}>FORÇA CONSTRUÍDA UM DIA DE CADA VEZ</Text>
            <Text style={styles.headline}>Mais forte{"\n"}<Text style={styles.headlineAccent}>a cada treino.</Text></Text>
            <Text style={styles.heroCopy}>Treino, alimentação e progresso em um só lugar. Comece com o seu próximo passo.</Text>
          </View>

          <View style={styles.authCard}>
            <View style={styles.modeSwitch} accessibilityRole="tablist">
              <ModeTab label="Entrar" active={!isRegister} onPress={() => switchMode("login")} />
              <ModeTab label="Criar conta" active={isRegister} onPress={() => switchMode("register")} />
            </View>

            <Text style={styles.formTitle}>{isRegister ? "Crie seu espaço" : "Bom ter você de volta"}</Text>
            <Text style={styles.formSubtitle}>{isRegister ? "Seu próximo objetivo começa por aqui." : "Entre para continuar de onde parou."}</Text>

            {!!notice && <Text accessibilityRole="alert" style={[s.text,{marginBottom:16}]}>{notice}</Text>}

            {isRegister && (
              <FormField
                label="NOME"
                value={name}
                onChangeText={setName}
                placeholder="Como podemos chamar você?"
                autoComplete="name"
                returnKeyType="next"
                editable={!submitting}
              />
            )}

            <FormField
              label="E-MAIL"
              value={email}
              onChangeText={setEmail}
              placeholder="voce@email.com"
              autoCapitalize="none"
              autoComplete="email"
              keyboardType="email-address"
              returnKeyType="next"
              editable={!submitting}
            />

            <FormField
              label="SENHA"
              value={password}
              onChangeText={setPassword}
              placeholder="Mínimo de 8 caracteres"
              secureTextEntry={!showPassword}
              autoComplete={isRegister ? "new-password" : "current-password"}
              returnKeyType={isRegister ? "next" : "go"}
              editable={!submitting}
              onSubmitEditing={isRegister ? undefined : handleSubmit}
              rightAction={(
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={showPassword ? "Ocultar senha" : "Exibir senha"}
                  onPress={() => setShowPassword((value) => !value)}
                  hitSlop={10}
                >
                  <Text style={styles.showPassword}>{showPassword ? "OCULTAR" : "EXIBIR"}</Text>
                </Pressable>
              )}
            />

            {isRegister && (
              <FormField
                label="CONFIRMAR SENHA"
                value={confirmation}
                onChangeText={setConfirmation}
                placeholder="Digite a senha mais uma vez"
                secureTextEntry={!showPassword}
                autoComplete="new-password"
                returnKeyType="go"
                editable={!submitting}
                onSubmitEditing={handleSubmit}
              />
            )}

            {!isRegister && (
              <View style={styles.secureNote}>
                <Text style={styles.lockGlyph}>◆</Text>
                <Text style={styles.secureNoteText}>Sua sessão é protegida com criptografia.</Text>
              </View>
            )}

            {errorMessage ? (
              <View style={styles.errorBox} accessible accessibilityLabel={`Erro: ${errorMessage}`}>
                <Text style={styles.errorIcon}>!</Text>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <Pressable
              accessibilityRole="button"
              onPress={handleSubmit}
              disabled={submitting}
              style={({ pressed }) => [styles.submitButton, pressed && !submitting && styles.submitPressed, submitting && styles.submitDisabled]}
            >
              {submitting ? <ActivityIndicator color={C.background} /> : (
                <>
                  <Text style={styles.submitText}>{isRegister ? "Criar minha conta" : "Entrar na minha conta"}</Text>
                  <Text style={styles.submitArrow}>↗</Text>
                </>
              )}
            </Pressable>

            <Text style={styles.termsText}>{isRegister ? "Ao continuar, use o app com responsabilidade." : "Ainda não tem uma conta?"}</Text>
            {!isRegister && (
              <Pressable onPress={() => switchMode("register")} style={styles.inlineLink} accessibilityRole="button">
                <Text style={styles.inlineLinkText}>Comece seu cadastro</Text>
              </Pressable>
            )}
          </View>

          <View style={styles.footer}>
            <View style={styles.footerRule} />
            <Text style={styles.footerText}>TREINO INTELIGENTE · PROGRESSO REAL</Text>
            <View style={styles.footerRule} />
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}

function FormField({ label, rightAction, ...inputProps }: FieldProps) {
  return (
    <View style={styles.fieldGroup}>
      <View style={styles.fieldLabelRow}>
        <Text style={styles.fieldLabel}>{label}</Text>
        {rightAction}
      </View>
      <TextInput
        {...inputProps}
        style={styles.input}
        placeholderTextColor="#708076"
        selectionColor={C.green}
        autoCorrect={false}
        accessible
        accessibilityLabel={label}
      />
    </View>
  );
}

function ModeTab({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="tab"
      accessibilityState={{ selected: active }}
      style={[styles.modeTab, active && styles.modeTabActive]}
    >
      <Text style={[styles.modeTabText, active && styles.modeTabTextActive]}>{label}</Text>
    </Pressable>
  );
}

function BrandMark({ size = "small" }: { size?: "small" | "large" }) {
  return (
    <Image 
      source={require('./assets/fitsphere-icon.png')} 
      style={size === "large" ? styles.brandMarkLarge : styles.brandMark}
    />
  );
}

function Brand() {
  return (
    <View style={styles.brandRow}>
      <BrandMark />
      <View>
        <Text style={styles.brandName}>FIT SPHERE</Text>
        <Text style={styles.brandSub}>FITNESS & NUTRIÇÃO</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  safeArea: { flex: 1, backgroundColor: C.background },
  loadingScreen: { flex: 1, backgroundColor: C.background, alignItems: "center", justifyContent: "center" },
  scrollContent: { flexGrow: 1, paddingHorizontal: 24, paddingTop: 14, paddingBottom: 28 },
  topLine: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  brandRow: { flexDirection: "row", alignItems: "center", gap: 10 },
  brandMark: { width: 38, height: 38, borderRadius: 12, borderColor: 'lime', borderWidth: 1.5, overflow: 'hidden' },
  brandMarkLarge: { width: 48, height: 48, borderRadius: 15, borderColor: 'lime', borderWidth: 1.5, overflow: 'hidden' },
  brandName: { color: C.text, letterSpacing: 1.3, fontWeight: "900", fontSize: 12 },
  brandSub: { color: C.muted, letterSpacing: 1.25, fontSize: 8, marginTop: 3 },
  topBadge: { flexDirection: "row", alignItems: "center", gap: 7, paddingVertical: 8, paddingHorizontal: 9, borderRadius: 20, borderWidth: 1, borderColor: C.border, flexShrink: 1, maxWidth: 158 },
  badgeDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: C.green },
  topBadgeText: { color: C.muted, fontSize: 7, letterSpacing: 0.45, fontWeight: "700", flexShrink: 1 },
  hero: { marginTop: 42, marginBottom: 28 },
  eyebrow: { color: C.green, fontSize: 9, letterSpacing: 1.5, fontWeight: "800" },
  headline: { color: C.text, fontSize: 42, fontWeight: "900", lineHeight: 46, letterSpacing: -1.3, marginTop: 13 },
  headlineAccent: { color: C.green },
  heroCopy: { color: C.muted, fontSize: 14, lineHeight: 21, marginTop: 12, maxWidth: 330 },
  authCard: { backgroundColor: C.surface, borderRadius: 22, borderColor: C.border, borderWidth: 1, padding: 18 },
  modeSwitch: { flexDirection: "row", backgroundColor: C.background, padding: 4, borderRadius: 13, marginBottom: 22 },
  modeTab: { flex: 1, minHeight: 40, alignItems: "center", justifyContent: "center", borderRadius: 10 },
  modeTabActive: { backgroundColor: C.surfaceRaised },
  modeTabText: { color: C.muted, fontSize: 12, fontWeight: "700" },
  modeTabTextActive: { color: C.text },
  formTitle: { color: C.text, fontSize: 20, fontWeight: "800", letterSpacing: -0.4 },
  formSubtitle: { color: C.muted, fontSize: 12, marginTop: 5, marginBottom: 19 },
  fieldGroup: { marginBottom: 15 },
  fieldLabelRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 8 },
  fieldLabel: { color: "#B5C0B8", fontSize: 9, letterSpacing: 1.2, fontWeight: "800" },
  showPassword: { color: C.green, fontSize: 9, letterSpacing: 0.8, fontWeight: "800" },
  input: { minHeight: 49, borderRadius: 11, borderWidth: 1, borderColor: C.border, backgroundColor: C.background, color: C.text, paddingHorizontal: 14, fontSize: 13 },
  secureNote: { flexDirection: "row", alignItems: "center", gap: 7, marginTop: 1, marginBottom: 17 },
  lockGlyph: { fontSize: 8, color: C.green },
  secureNoteText: { color: C.muted, fontSize: 10 },
  errorBox: { flexDirection: "row", gap: 9, padding: 11, backgroundColor: "#321D1D", borderRadius: 10, borderWidth: 1, borderColor: "#663936", marginBottom: 14 },
  errorIcon: { color: C.red, fontWeight: "900", fontSize: 12 },
  errorText: { color: "#FFC2BD", fontSize: 11, lineHeight: 16, flex: 1 },
  submitButton: { minHeight: 52, borderRadius: 12, paddingHorizontal: 16, backgroundColor: C.green, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 12 },
  submitPressed: { transform: [{ scale: 0.985 }], opacity: 0.92 },
  submitDisabled: { opacity: 0.65 },
  submitText: { color: C.background, fontWeight: "900", fontSize: 13 },
  submitArrow: { color: C.background, fontWeight: "900", fontSize: 18, marginTop: -2 },
  termsText: { color: C.muted, textAlign: "center", fontSize: 10, lineHeight: 15, marginTop: 16 },
  inlineLink: { alignSelf: "center", paddingVertical: 7 },
  inlineLinkText: { color: C.green, fontSize: 11, fontWeight: "800" },
  footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 10, marginTop: 24 },
  footerRule: { height: 1, flex: 1, backgroundColor: C.border },
  footerText: { color: "#718077", fontSize: 8, fontWeight: "700", letterSpacing: 1 },
});
