import React, { useState, useEffect, useRef } from 'react';
import { 
  LayoutDashboard, 
  ClipboardList, 
  Calendar, 
  Video, 
  Plus, 
  CheckCircle2, 
  Clock, 
  AlertCircle,
  User,
  Search,
  ChevronRight,
  Loader2,
  Upload,
  Play,
  Users,
  Award,
  Briefcase,
  Star,
  TrendingUp,
  Building2,
  Mail,
  ShieldAlert,
  MessageSquare,
  History,
  Lock,
  Globe,
  Key,
  LogOut,
  Circle
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { User as UserType, ServiceOrder, Schedule, Technician, Client, ChatRoom, Message, AccessLog, UserStatus } from './types';

// --- Components ---

const SidebarItem = ({ icon: Icon, label, active, onClick }: { icon: any, label: string, active: boolean, onClick: () => void }) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 ${
      active 
        ? 'bg-indigo-600 text-white shadow-lg shadow-indigo-200' 
        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-900'
    }`}
  >
    <Icon size={20} />
    <span className="font-medium">{label}</span>
  </button>
);

const StatusBadge = ({ status }: { status: ServiceOrder['status'] }) => {
  const styles = {
    pending: 'bg-amber-100 text-amber-700 border-amber-200',
    in_progress: 'bg-blue-100 text-blue-700 border-blue-200',
    completed: 'bg-emerald-100 text-emerald-700 border-emerald-200',
    cancelled: 'bg-rose-100 text-rose-700 border-rose-200',
  };
  const labels = {
    pending: 'Pendente',
    in_progress: 'Em Andamento',
    completed: 'Concluído',
    cancelled: 'Cancelado',
  };
  return (
    <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${styles[status]}`}>
      {labels[status]}
    </span>
  );
};

const PriorityBadge = ({ priority }: { priority: ServiceOrder['priority'] }) => {
  const styles = {
    low: 'text-slate-500',
    medium: 'text-amber-600',
    high: 'text-rose-600',
  };
  return (
    <span className={`flex items-center gap-1 text-xs font-bold uppercase tracking-wider ${styles[priority]}`}>
      <AlertCircle size={12} />
      {priority}
    </span>
  );
};

// --- Main App ---

export default function App() {
  const [user, setUser] = useState<UserType | null>(null);
  const [loginError, setLoginError] = useState("");
  const [isRegistering, setIsRegistering] = useState(false);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'orders' | 'schedules' | 'veo' | 'account' | 'team' | 'clients' | 'chat' | 'logs'>('dashboard');
  const [orders, setOrders] = useState<ServiceOrder[]>([]);
  const [schedules, setSchedules] = useState<Schedule[]>([]);
  const [technicians, setTechnicians] = useState<Technician[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [chatRooms, setChatRooms] = useState<ChatRoom[]>([]);
  const [activeRoom, setActiveRoom] = useState<ChatRoom | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [accessLogs, setAccessLogs] = useState<AccessLog[]>([]);
  const [userStatuses, setUserStatuses] = useState<UserStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [isAddingOrder, setIsAddingOrder] = useState(false);
  const [isAddingSchedule, setIsAddingSchedule] = useState(false);
  const [isAddingTechnician, setIsAddingTechnician] = useState(false);
  const [isAddingClient, setIsAddingClient] = useState(false);
  const [isAddingRoom, setIsAddingRoom] = useState(false);
  const [isJoiningRoom, setIsJoiningRoom] = useState(false);
  const [roomToJoin, setRoomToJoin] = useState<ChatRoom | null>(null);
  const [isVerifyingPdf, setIsVerifyingPdf] = useState(false);
  const [pdfUsername, setPdfUsername] = useState("");
  const [pdfPassword, setPdfPassword] = useState("");
  const [pdfError, setPdfError] = useState("");

  // Veo State
  const [veoImage, setVeoImage] = useState<string | null>(null);
  const [veoVideoUrl, setVeoVideoUrl] = useState<string | null>(null);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [veoProgress, setVeoProgress] = useState("");
  const [hasApiKey, setHasApiKey] = useState(false);

  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    checkSession();
    checkApiKey();
  }, []);

  useEffect(() => {
    if (user) {
      fetchData();
    }
  }, [user]);

  const checkSession = async () => {
    try {
      const res = await fetch('/api/me');
      if (res.ok) {
        const userData = await res.json();
        setUser(userData);
      }
    } catch (error) {
      console.error("Session check failed:", error);
    } finally {
      setLoading(false);
    }
  };

  const handleLogin = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoginError("");
    const formData = new FormData(e.currentTarget);
    const username = formData.get('username');
    const password = formData.get('password');

    try {
      const res = await fetch('/api/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password }),
      });

      if (res.ok) {
        const userData = await res.json();
        setUser(userData);
      } else {
        const error = await res.json();
        setLoginError(error.error || "Erro ao fazer login");
      }
    } catch (error) {
      setLoginError("Erro de conexão com o servidor");
    }
  };

  const handleRegister = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setLoginError("");
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    try {
      const res = await fetch('/api/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        setIsRegistering(false);
        alert("Conta criada com sucesso! Faça login para continuar.");
      } else {
        const error = await res.json();
        setLoginError(error.error || "Erro ao criar conta");
      }
    } catch (error) {
      setLoginError("Erro de conexão com o servidor");
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    try {
      const res = await fetch('/api/users/me', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });

      if (res.ok) {
        alert("Perfil atualizado com sucesso!");
        checkSession();
      } else {
        alert("Erro ao atualizar perfil");
      }
    } catch (error) {
      alert("Erro de conexão");
    }
  };

  const handleLogout = async () => {
    await fetch('/api/logout', { method: 'POST' });
    setUser(null);
    setActiveTab('dashboard');
  };

  const checkApiKey = async () => {
    // @ts-ignore
    const selected = await window.aistudio.hasSelectedApiKey();
    setHasApiKey(selected);
  };

  const handleOpenKeyDialog = async () => {
    // @ts-ignore
    await window.aistudio.openSelectKey();
    setHasApiKey(true);
  };

  const fetchData = async () => {
    setLoading(true);
    try {
      const [ordersRes, schedulesRes, techsRes, clientsRes, roomsRes, logsRes, statusRes] = await Promise.all([
        fetch('/api/service-orders'),
        fetch('/api/schedules'),
        fetch('/api/technicians'),
        fetch('/api/clients'),
        fetch('/api/chat/rooms'),
        fetch('/api/logs/access'),
        fetch('/api/users/status')
      ]);
      if (ordersRes.ok) setOrders(await ordersRes.json());
      if (schedulesRes.ok) setSchedules(await schedulesRes.json());
      if (techsRes.ok) setTechnicians(await techsRes.json());
      if (clientsRes.ok) setClients(await clientsRes.json());
      if (roomsRes.ok) setChatRooms(await roomsRes.json());
      if (logsRes.ok) setAccessLogs(await logsRes.json());
      if (statusRes.ok) setUserStatuses(await statusRes.json());
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  const fetchMessages = async (roomId: number) => {
    try {
      const res = await fetch(`/api/chat/rooms/${roomId}/messages`);
      if (res.ok) setMessages(await res.json());
    } catch (error) {
      console.error("Error fetching messages:", error);
    }
  };

  const fetchUserStatuses = async () => {
    try {
      const res = await fetch('/api/users/status');
      if (res.ok) setUserStatuses(await res.json());
    } catch (error) {
      console.error("Error fetching statuses:", error);
    }
  };

  useEffect(() => {
    let interval: any;
    if (user && activeTab === 'chat' && activeRoom) {
      interval = setInterval(() => fetchMessages(activeRoom.id), 3000);
    }
    return () => clearInterval(interval);
  }, [user, activeTab, activeRoom]);

  useEffect(() => {
    let interval: any;
    if (user && (activeTab === 'chat' || activeTab === 'logs')) {
      interval = setInterval(fetchUserStatuses, 5000);
    }
    return () => clearInterval(interval);
  }, [user, activeTab]);

  const handleCreateRoom = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    
    try {
      const res = await fetch('/api/chat/rooms', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data),
      });
      
      if (res.ok) {
        const result = await res.json();
        setIsAddingRoom(false);
        fetchData();
        if (result.access_code) {
          alert(`Sala privada criada! Código de acesso: ${result.access_code}`);
        }
      } else {
        const err = await res.json();
        alert(err.error || "Erro ao criar sala");
      }
    } catch (error) {
      alert("Erro de conexão");
    }
  };

  const handleJoinRoom = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());
    
    try {
      const res = await fetch('/api/chat/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...data, room_id: roomToJoin?.id }),
      });
      
      if (res.ok) {
        setActiveRoom(roomToJoin);
        setIsJoiningRoom(false);
        setRoomToJoin(null);
        fetchMessages(roomToJoin!.id);
      } else {
        const err = await res.json();
        alert(err.error || "Erro ao entrar na sala");
      }
    } catch (error) {
      alert("Erro de conexão");
    }
  };

  const handleSendMessage = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!activeRoom) return;
    const formData = new FormData(e.currentTarget);
    const content = formData.get('content') as string;
    if (!content.trim()) return;

    e.currentTarget.reset();
    
    try {
      const res = await fetch(`/api/chat/rooms/${activeRoom.id}/messages`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ content }),
      });
      
      if (res.ok) {
        fetchMessages(activeRoom.id);
      }
    } catch (error) {
      console.error("Error sending message:", error);
    }
  };

  const handleUpdateStatus = async (status: UserStatus['status']) => {
    try {
      const res = await fetch('/api/me/status', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      if (res.ok) {
        checkSession();
        fetchUserStatuses();
      }
    } catch (error) {
      console.error("Error updating status:", error);
    }
  };
  const handleAddClient = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    const res = await fetch('/api/clients', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (res.ok) {
      setIsAddingClient(false);
      fetchData();
    }
  };

  const handleAddTechnician = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = Object.fromEntries(formData.entries());

    const res = await fetch('/api/technicians', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (res.ok) {
      setIsAddingTechnician(false);
      fetchData();
    }
  };

  const handleSendSchedule = (schedule: Schedule, type: 'email' | 'phone') => {
    const message = `Olá ${schedule.technician_name}, você tem um novo agendamento:\nCliente: ${schedule.customer_name}\nData: ${new Date(schedule.scheduled_at).toLocaleDateString('pt-BR')}\nHora: ${new Date(schedule.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}`;
    
    if (type === 'phone') {
      window.open(`https://wa.me/?text=${encodeURIComponent(message)}`, '_blank');
    } else {
      window.location.href = `mailto:?subject=Novo Agendamento&body=${encodeURIComponent(message)}`;
    }
  };

  const generateGerencialPdf = () => {
    const doc = new jsPDF();
    doc.setFontSize(18);
    doc.text("Relatório Gerencial de Agendamentos", 14, 22);
    doc.setFontSize(11);
    doc.setTextColor(100);
    doc.text(`Gerado em: ${new Date().toLocaleString('pt-BR')}`, 14, 30);

    const tableData = schedules.map(s => [
      s.id,
      s.technician_name,
      s.customer_name,
      new Date(s.scheduled_at).toLocaleDateString('pt-BR'),
      new Date(s.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })
    ]);

    autoTable(doc, {
      startY: 40,
      head: [['ID', 'Técnico', 'Cliente', 'Data', 'Hora']],
      body: tableData,
      theme: 'striped',
      headStyles: { fillColor: [79, 70, 229] }
    });

    doc.save(`agenda_gerencial_${new Date().toISOString().split('T')[0]}.pdf`);
    setIsVerifyingPdf(false);
    setPdfPassword("");
  };

  const handlePdfAuth = (e: React.FormEvent) => {
    e.preventDefault();
    // Check against current user or default admin
    const isValid = (pdfUsername === 'admin' && pdfPassword === 'admin123') || 
                  (user && pdfUsername === user.username && pdfPassword === 'admin123'); // Simple demo logic
    
    if (isValid) {
      generateGerencialPdf();
      setPdfError("");
      setPdfUsername("");
    } else {
      setPdfError("Usuário ou senha incorretos.");
    }
  };

  const handleAddOrder = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      customer_name: formData.get('customer_name'),
      description: formData.get('description'),
      priority: formData.get('priority'),
    };

    const res = await fetch('/api/service-orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (res.ok) {
      setIsAddingOrder(false);
      fetchData();
    }
  };

  const handleAddSchedule = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const data = {
      service_order_id: formData.get('service_order_id'),
      technician_name: formData.get('technician_name'),
      scheduled_at: formData.get('scheduled_at'),
    };

    const res = await fetch('/api/schedules', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });

    if (res.ok) {
      setIsAddingSchedule(false);
      fetchData();
    }
  };

  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setVeoImage(reader.result as string);
      };
      reader.readAsDataURL(file);
    }
  };

  const generateVeoVideo = async () => {
    if (!veoImage) return;
    setIsGeneratingVideo(true);
    setVeoProgress("Iniciando geração de vídeo...");
    setVeoVideoUrl(null);

    try {
      const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
      const base64Data = veoImage.split(',')[1];

      let operation = await ai.models.generateVideos({
        model: 'veo-3.1-fast-generate-preview',
        prompt: 'Animate this technical support scene, showing movement and professional atmosphere',
        image: {
          imageBytes: base64Data,
          mimeType: 'image/png',
        },
        config: {
          numberOfVideos: 1,
          resolution: '720p',
          aspectRatio: '16:9'
        }
      });

      setVeoProgress("Processando vídeo (pode levar alguns minutos)...");

      while (!operation.done) {
        await new Promise(resolve => setTimeout(resolve, 10000));
        operation = await ai.operations.getVideosOperation({ operation: operation });
      }

      const downloadLink = operation.response?.generatedVideos?.[0]?.video?.uri;
      if (downloadLink) {
        const response = await fetch(downloadLink, {
          method: 'GET',
          headers: {
            'x-goog-api-key': process.env.GEMINI_API_KEY as string,
          },
        });
        const blob = await response.blob();
        setVeoVideoUrl(URL.createObjectURL(blob));
      }
    } catch (error: any) {
      console.error("Veo Error:", error);
      if (error.message?.includes("Requested entity was not found")) {
        setHasApiKey(false);
        alert("Sua chave de API expirou ou é inválida. Por favor, selecione novamente.");
      } else {
        alert("Erro ao gerar vídeo. Tente novamente.");
      }
    } finally {
      setIsGeneratingVideo(false);
      setVeoProgress("");
    }
  };

  if (loading && !user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50">
        <Loader2 className="animate-spin text-indigo-600" size={48} />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-slate-50 p-4">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="bg-white w-full max-w-md p-8 rounded-3xl shadow-xl border border-slate-200"
        >
          <div className="flex flex-col items-center mb-8">
            <div className="w-16 h-16 bg-indigo-600 rounded-2xl flex items-center justify-center text-white shadow-lg shadow-indigo-100 mb-4">
              <LayoutDashboard size={32} />
            </div>
            <h1 className="text-2xl font-bold tracking-tight">TechFlow SaaS</h1>
            <p className="text-slate-500 text-sm">
              {isRegistering ? 'Crie sua conta de suporte' : 'Entre com suas credenciais de suporte'}
            </p>
          </div>

          <form onSubmit={isRegistering ? handleRegister : handleLogin} className="flex flex-col gap-4">
            {isRegistering && (
              <>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nome Completo</label>
                  <input 
                    name="name" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Seu nome"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">E-mail</label>
                  <input 
                    type="email"
                    name="email" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="seu@email.com"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Setor</label>
                  <input 
                    name="sector" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: TI, Suporte, Vendas"
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Usuário</label>
              <input 
                name="username" 
                required 
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="admin"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Senha</label>
              <input 
                type="password"
                name="password" 
                required 
                className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                placeholder="••••••••"
              />
            </div>
            
            {loginError && (
              <p className="text-rose-600 text-xs font-semibold bg-rose-50 p-3 rounded-lg border border-rose-100">
                {loginError}
              </p>
            )}

            <button 
              type="submit"
              className="w-full bg-indigo-600 text-white py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100 mt-2"
            >
              {isRegistering ? 'Criar Conta' : 'Acessar Painel'}
            </button>
          </form>
          
          <div className="mt-8 pt-6 border-t border-slate-100 text-center">
            <button 
              onClick={() => {
                setIsRegistering(!isRegistering);
                setLoginError("");
              }}
              className="text-sm font-semibold text-indigo-600 hover:underline"
            >
              {isRegistering ? 'Já tem uma conta? Faça login' : 'Não tem uma conta? Cadastre-se'}
            </button>
            {!isRegistering && (
              <p className="text-[10px] text-slate-400 mt-4">
                Credenciais padrão: <span className="font-bold">admin</span> / <span className="font-bold">admin123</span>
              </p>
            )}
          </div>
        </motion.div>
      </div>
    );
  }

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-900">
      {/* Sidebar */}
      <aside className="w-64 bg-white border-r border-slate-200 p-6 flex flex-col gap-8">
        <div className="flex items-center gap-3 px-2">
          <div className="w-10 h-10 bg-indigo-600 rounded-xl flex items-center justify-center text-white shadow-lg shadow-indigo-100">
            <LayoutDashboard size={24} />
          </div>
          <h1 className="text-xl font-bold tracking-tight">TechFlow</h1>
        </div>

        <nav className="flex flex-col gap-2 flex-1">
          <SidebarItem 
            icon={LayoutDashboard} 
            label="Dashboard" 
            active={activeTab === 'dashboard'} 
            onClick={() => setActiveTab('dashboard')} 
          />
          <SidebarItem 
            icon={ClipboardList} 
            label="Ordens de Serviço" 
            active={activeTab === 'orders'} 
            onClick={() => setActiveTab('orders')} 
          />
          <SidebarItem 
            icon={Calendar} 
            label="Agendamentos" 
            active={activeTab === 'schedules'} 
            onClick={() => setActiveTab('schedules')} 
          />
          <SidebarItem 
            icon={Users} 
            label="Equipe" 
            active={activeTab === 'team'} 
            onClick={() => setActiveTab('team')} 
          />
          <SidebarItem 
            icon={Building2} 
            label="Clientes" 
            active={activeTab === 'clients'} 
            onClick={() => setActiveTab('clients')} 
          />
          <SidebarItem 
            icon={MessageSquare} 
            label="Chat" 
            active={activeTab === 'chat'} 
            onClick={() => setActiveTab('chat')} 
          />
          <SidebarItem 
            icon={History} 
            label="Logs de Acesso" 
            active={activeTab === 'logs'} 
            onClick={() => setActiveTab('logs')} 
          />
          <SidebarItem 
            icon={Video} 
            label="AI Video (Veo)" 
            active={activeTab === 'veo'} 
            onClick={() => setActiveTab('veo')} 
          />
          <SidebarItem 
            icon={User} 
            label="Minha Conta" 
            active={activeTab === 'account'} 
            onClick={() => setActiveTab('account')} 
          />
        </nav>

        <div className="p-4 bg-slate-100 rounded-2xl">
          <div className="flex items-center gap-3 mb-3">
            <div className="w-8 h-8 rounded-full bg-slate-300 overflow-hidden">
              <img src={`https://picsum.photos/seed/${user.username}/100/100`} alt="User" referrerPolicy="no-referrer" />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold truncate">{user.name}</p>
              <p className="text-xs text-slate-500 truncate">@{user.username}</p>
            </div>
          </div>
          <button 
            onClick={handleLogout}
            className="w-full text-xs font-bold text-rose-600 hover:bg-rose-50 py-2 rounded-lg transition-colors border border-transparent hover:border-rose-100"
          >
            Sair do Sistema
          </button>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 overflow-y-auto p-8">
        <header className="flex justify-between items-center mb-8">
          <div>
            <h2 className="text-3xl font-bold text-slate-900">
              {activeTab === 'dashboard' && 'Visão Geral'}
              {activeTab === 'orders' && 'Ordens de Serviço'}
              {activeTab === 'schedules' && 'Agenda Técnica'}
              {activeTab === 'team' && 'Equipe Técnica'}
              {activeTab === 'clients' && 'Gestão de Clientes'}
              {activeTab === 'veo' && 'Animação AI com Veo'}
              {activeTab === 'account' && 'Gerenciamento de Conta'}
            </h2>
            <p className="text-slate-500 mt-1">
              {activeTab === 'dashboard' && 'Acompanhe o status do seu atendimento em tempo real.'}
              {activeTab === 'orders' && 'Gerencie e crie novas ordens de serviço.'}
              {activeTab === 'schedules' && 'Organize as visitas dos técnicos.'}
              {activeTab === 'team' && 'Gerencie o desempenho e cadastro da sua equipe.'}
              {activeTab === 'clients' && 'Acompanhe seus clientes, contratos e SLAs.'}
              {activeTab === 'veo' && 'Transforme fotos de suporte em vídeos dinâmicos.'}
              {activeTab === 'account' && 'Atualize suas informações pessoais e de acesso.'}
            </p>
          </div>

          <div className="flex gap-3">
            {activeTab === 'orders' && (
              <button 
                onClick={() => setIsAddingOrder(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
              >
                <Plus size={20} /> Nova OS
              </button>
            )}
            {activeTab === 'schedules' && (
              <div className="flex gap-3">
                <button 
                  onClick={() => setIsVerifyingPdf(true)}
                  className="bg-slate-100 text-slate-700 px-4 py-2 rounded-xl font-medium flex items-center gap-2 hover:bg-slate-200 transition-colors"
                >
                  <Upload size={20} /> Baixar Agenda Gerencial (PDF)
                </button>
                <button 
                  onClick={() => setIsAddingSchedule(true)}
                  className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
                >
                  <Plus size={20} /> Agendar Técnico
                </button>
              </div>
            )}
            {activeTab === 'team' && (
              <button 
                onClick={() => setIsAddingTechnician(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
              >
                <Plus size={20} /> Novo Técnico
              </button>
            )}
            {activeTab === 'clients' && (
              <button 
                onClick={() => setIsAddingClient(true)}
                className="bg-indigo-600 text-white px-4 py-2 rounded-xl font-medium flex items-center gap-2 hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
              >
                <Plus size={20} /> Novo Cliente
              </button>
            )}
          </div>
        </header>

        {loading ? (
          <div className="flex items-center justify-center h-64">
            <Loader2 className="animate-spin text-indigo-600" size={48} />
          </div>
        ) : (
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <motion.div 
                key="dashboard"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="grid grid-cols-1 md:grid-cols-3 gap-6"
              >
                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-amber-50 text-amber-600 rounded-2xl">
                      <Clock size={24} />
                    </div>
                    <span className="text-xs font-bold text-slate-400 uppercase">Pendentes</span>
                  </div>
                  <p className="text-4xl font-bold">{orders.filter(o => o.status === 'pending').length}</p>
                  <p className="text-sm text-slate-500 mt-1">Aguardando atendimento</p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-blue-50 text-blue-600 rounded-2xl">
                      <Loader2 size={24} />
                    </div>
                    <span className="text-xs font-bold text-slate-400 uppercase">Em Curso</span>
                  </div>
                  <p className="text-4xl font-bold">{orders.filter(o => o.status === 'in_progress').length}</p>
                  <p className="text-sm text-slate-500 mt-1">Técnicos trabalhando</p>
                </div>

                <div className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm">
                  <div className="flex items-center justify-between mb-4">
                    <div className="p-3 bg-emerald-50 text-emerald-600 rounded-2xl">
                      <CheckCircle2 size={24} />
                    </div>
                    <span className="text-xs font-bold text-slate-400 uppercase">Concluídas</span>
                  </div>
                  <p className="text-4xl font-bold">{orders.filter(o => o.status === 'completed').length}</p>
                  <p className="text-sm text-slate-500 mt-1">Serviços finalizados</p>
                </div>

                <div className="md:col-span-2 bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-6 border-bottom border-slate-100 flex justify-between items-center">
                    <h3 className="font-bold text-lg">Últimas Ordens de Serviço</h3>
                    <button onClick={() => setActiveTab('orders')} className="text-indigo-600 text-sm font-semibold hover:underline">Ver todas</button>
                  </div>
                  <div className="divide-y divide-slate-100">
                    {orders.slice(0, 5).map(order => (
                      <div key={order.id} className="p-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 bg-slate-100 rounded-full flex items-center justify-center text-slate-500">
                            <User size={20} />
                          </div>
                          <div>
                            <p className="font-semibold">{order.customer_name}</p>
                            <p className="text-xs text-slate-500 truncate max-w-xs">{order.description}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-4">
                          <PriorityBadge priority={order.priority} />
                          <StatusBadge status={order.status} />
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
                  <div className="p-6 border-bottom border-slate-100">
                    <h3 className="font-bold text-lg">Próximas Visitas</h3>
                  </div>
                  <div className="p-4 flex flex-col gap-4">
                    {schedules.slice(0, 4).map(schedule => (
                      <div key={schedule.id} className="flex gap-4 p-3 rounded-2xl bg-slate-50 border border-slate-100">
                        <div className="flex flex-col items-center justify-center bg-white rounded-xl px-3 py-1 border border-slate-200 min-w-[60px]">
                          <span className="text-[10px] uppercase font-bold text-slate-400">
                            {new Date(schedule.scheduled_at).toLocaleDateString('pt-BR', { month: 'short' })}
                          </span>
                          <span className="text-xl font-bold text-indigo-600">
                            {new Date(schedule.scheduled_at).getDate()}
                          </span>
                        </div>
                        <div>
                          <p className="font-semibold text-sm">{schedule.technician_name}</p>
                          <p className="text-xs text-slate-500">Cliente: {schedule.customer_name}</p>
                          <p className="text-xs font-medium text-indigo-600 mt-1">
                            {new Date(schedule.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </motion.div>
            )}

            {activeTab === 'orders' && (
              <motion.div 
                key="orders"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
              >
                <table className="w-full text-left">
                  <thead className="bg-slate-50 border-b border-slate-200">
                    <tr>
                      <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">ID</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Cliente</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Descrição</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Prioridade</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status</th>
                      <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Data</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {orders.map(order => (
                      <tr key={order.id} className="hover:bg-slate-50 transition-colors">
                        <td className="px-6 py-4 text-sm font-mono text-slate-400">#{order.id}</td>
                        <td className="px-6 py-4 font-semibold">{order.customer_name}</td>
                        <td className="px-6 py-4 text-sm text-slate-600 max-w-xs truncate">{order.description}</td>
                        <td className="px-6 py-4"><PriorityBadge priority={order.priority} /></td>
                        <td className="px-6 py-4"><StatusBadge status={order.status} /></td>
                        <td className="px-6 py-4 text-sm text-slate-500">
                          {new Date(order.created_at).toLocaleDateString('pt-BR')}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </motion.div>
            )}

            {activeTab === 'schedules' && (
              <motion.div 
                key="schedules"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6"
              >
                {schedules.map(schedule => (
                  <div key={schedule.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex justify-between items-start mb-4">
                      <div className="w-12 h-12 bg-indigo-50 text-indigo-600 rounded-2xl flex items-center justify-center">
                        <Calendar size={24} />
                      </div>
                      <div className="text-right">
                        <p className="text-xs font-bold text-slate-400 uppercase">Agendado para</p>
                        <p className="font-bold text-indigo-600">
                          {new Date(schedule.scheduled_at).toLocaleDateString('pt-BR')}
                        </p>
                      </div>
                    </div>
                    <h4 className="text-lg font-bold mb-1">{schedule.technician_name}</h4>
                    <p className="text-sm text-slate-500 mb-4 flex items-center gap-2">
                      <User size={14} /> Cliente: {schedule.customer_name}
                    </p>
                    <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                      <span className="text-sm font-medium text-slate-600 flex items-center gap-2">
                        <Clock size={16} /> {new Date(schedule.scheduled_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                      </span>
                      <div className="flex gap-2">
                        <button 
                          onClick={() => handleSendSchedule(schedule, 'email')}
                          className="p-2 text-slate-400 hover:text-indigo-600 hover:bg-indigo-50 rounded-lg transition-all"
                          title="Enviar por E-mail"
                        >
                          <Mail size={18} />
                        </button>
                        <button 
                          onClick={() => handleSendSchedule(schedule, 'phone')}
                          className="p-2 text-slate-400 hover:text-emerald-600 hover:bg-emerald-50 rounded-lg transition-all"
                          title="Enviar por WhatsApp"
                        >
                          <Play size={18} className="rotate-[-90deg]" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </motion.div>
            )}

            {activeTab === 'chat' && (
              <motion.div 
                key="chat"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                className="flex gap-6 h-[calc(100vh-200px)]"
              >
                {/* Room List */}
                <div className="w-80 bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                  <div className="p-4 border-b border-slate-100 flex justify-between items-center">
                    <h3 className="font-bold text-slate-900">Conversas</h3>
                    <button 
                      onClick={() => setIsAddingRoom(true)}
                      className="p-2 bg-indigo-50 text-indigo-600 rounded-xl hover:bg-indigo-100 transition-colors"
                    >
                      <Plus size={20} />
                    </button>
                  </div>
                  <div className="flex-1 overflow-y-auto p-2 flex flex-col gap-1">
                    {chatRooms.map(room => (
                      <button
                        key={room.id}
                        onClick={() => {
                          if (room.type === 'private' && room.creator_id !== user.id) {
                            setRoomToJoin(room);
                            setIsJoiningRoom(true);
                          } else {
                            setActiveRoom(room);
                            fetchMessages(room.id);
                          }
                        }}
                        className={`w-full p-3 rounded-2xl flex items-center gap-3 transition-all ${activeRoom?.id === room.id ? 'bg-indigo-600 text-white shadow-lg' : 'hover:bg-slate-50 text-slate-700'}`}
                      >
                        <div className={`p-2 rounded-xl ${activeRoom?.id === room.id ? 'bg-white/20' : 'bg-slate-100'}`}>
                          {room.type === 'private' ? <Lock size={18} /> : <Globe size={18} />}
                        </div>
                        <div className="flex-1 text-left min-w-0">
                          <p className="font-bold text-sm truncate">{room.name}</p>
                          <p className={`text-[10px] uppercase font-bold ${activeRoom?.id === room.id ? 'text-indigo-100' : 'text-slate-400'}`}>
                            {room.is_group ? 'Grupo' : 'Reunião'} • {room.type === 'private' ? 'Privada' : 'Pública'}
                          </p>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Chat Area */}
                <div className="flex-1 bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                  {activeRoom ? (
                    <>
                      <div className="p-4 border-b border-slate-100 flex justify-between items-center bg-slate-50/50">
                        <div>
                          <h3 className="font-bold text-slate-900">{activeRoom.name}</h3>
                          <p className="text-xs text-slate-500">Criado por: {activeRoom.creator_name}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          {activeRoom.type === 'private' && (
                            <span className="text-[10px] font-bold bg-amber-100 text-amber-700 px-2 py-1 rounded-lg flex items-center gap-1">
                              <Lock size={10} /> PRIVADA
                            </span>
                          )}
                        </div>
                      </div>
                      <div className="flex-1 overflow-y-auto p-6 flex flex-col gap-4">
                        {messages.map(msg => (
                          <div key={msg.id} className={`flex flex-col ${msg.sender_id === user.id ? 'items-end' : 'items-start'}`}>
                            <div className={`max-w-[70%] p-4 rounded-2xl shadow-sm ${msg.sender_id === user.id ? 'bg-indigo-600 text-white rounded-tr-none' : 'bg-slate-100 text-slate-800 rounded-tl-none'}`}>
                              <p className="text-xs font-bold mb-1 opacity-70">{msg.sender_name}</p>
                              <p className="text-sm">{msg.content}</p>
                            </div>
                            <span className="text-[10px] text-slate-400 mt-1 font-medium">
                              {new Date(msg.created_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                            </span>
                          </div>
                        ))}
                      </div>
                      <form onSubmit={handleSendMessage} className="p-4 border-t border-slate-100 flex gap-3">
                        <input 
                          name="content"
                          placeholder="Digite sua mensagem..."
                          className="flex-1 px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                        />
                        <button 
                          type="submit"
                          className="p-3 bg-indigo-600 text-white rounded-xl hover:bg-indigo-700 transition-all shadow-lg shadow-indigo-100"
                        >
                          <Play size={20} />
                        </button>
                      </form>
                    </>
                  ) : (
                    <div className="flex-1 flex flex-col items-center justify-center text-slate-400 p-12 text-center">
                      <div className="w-20 h-20 bg-slate-50 rounded-full flex items-center justify-center mb-6">
                        <MessageSquare size={40} />
                      </div>
                      <h3 className="text-xl font-bold text-slate-900 mb-2">Selecione uma conversa</h3>
                      <p className="max-w-xs">Escolha uma sala ao lado ou crie uma nova para começar a conversar.</p>
                    </div>
                  )}
                </div>

                {/* Right Sidebar (Room Info) */}
                <div className="w-72 bg-white rounded-3xl border border-slate-200 shadow-sm flex flex-col overflow-hidden">
                  <div className="p-4 border-b border-slate-100">
                    <h3 className="font-bold text-slate-900">Participantes</h3>
                  </div>
                  <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4">
                    {userStatuses.map(status => (
                      <div key={status.id} className="flex items-center gap-3">
                        <div className="relative">
                          <div className="w-10 h-10 rounded-full bg-slate-200 overflow-hidden">
                            <img src={`https://picsum.photos/seed/${status.username}/100/100`} alt={status.username} referrerPolicy="no-referrer" />
                          </div>
                          <div className={`absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full border-2 border-white ${
                            status.status === 'online' ? 'bg-emerald-500' : 
                            status.status === 'busy' ? 'bg-rose-500' : 
                            status.status === 'meeting' ? 'bg-amber-500' : 'bg-slate-300'
                          }`} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold truncate">{status.username}</p>
                          <p className="text-[10px] uppercase font-bold text-slate-400">
                            {status.status === 'online' ? 'Disponível' : 
                             status.status === 'busy' ? 'Ocupado' : 
                             status.status === 'meeting' ? 'Em Reunião' : 'Offline'}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                  {activeRoom && activeRoom.creator_id === user.id && activeRoom.type === 'private' && (
                    <div className="p-4 bg-indigo-50 border-t border-indigo-100">
                      <p className="text-[10px] font-bold text-indigo-400 uppercase mb-2">Código de Acesso</p>
                      <div className="bg-white p-3 rounded-xl border border-indigo-200 flex items-center justify-between">
                        <span className="font-mono font-bold text-indigo-600 tracking-wider">{activeRoom.access_code}</span>
                        <Key size={16} className="text-indigo-300" />
                      </div>
                      <p className="text-[10px] text-indigo-400 mt-2 font-medium">
                        Expira em: {new Date(activeRoom.expires_at!).toLocaleDateString('pt-BR')}
                      </p>
                    </div>
                  )}
                </div>
              </motion.div>
            )}

            {activeTab === 'logs' && (
              <motion.div 
                key="logs"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden"
              >
                <div className="p-6 border-b border-slate-100 flex justify-between items-center">
                  <h3 className="font-bold text-lg">Log de Acesso de Usuários</h3>
                  <div className="flex gap-2">
                    <button onClick={() => handleUpdateStatus('online')} className="px-3 py-1 bg-emerald-50 text-emerald-600 rounded-lg text-xs font-bold hover:bg-emerald-100 transition-colors">ONLINE</button>
                    <button onClick={() => handleUpdateStatus('busy')} className="px-3 py-1 bg-rose-50 text-rose-600 rounded-lg text-xs font-bold hover:bg-rose-100 transition-colors">OCUPADO</button>
                    <button onClick={() => handleUpdateStatus('meeting')} className="px-3 py-1 bg-amber-50 text-amber-600 rounded-lg text-xs font-bold hover:bg-amber-100 transition-colors">EM REUNIÃO</button>
                  </div>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left">
                    <thead className="bg-slate-50 border-b border-slate-200">
                      <tr>
                        <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Usuário</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Data</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Entrada</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Saída</th>
                        <th className="px-6 py-4 text-xs font-bold text-slate-400 uppercase tracking-wider">Status Atual</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {accessLogs.map(log => (
                        <tr key={log.id} className="hover:bg-slate-50 transition-colors">
                          <td className="px-6 py-4">
                            <div className="flex items-center gap-3">
                              <div className="w-8 h-8 rounded-full bg-slate-200 overflow-hidden">
                                <img src={`https://picsum.photos/seed/${log.username}/100/100`} alt={log.username} referrerPolicy="no-referrer" />
                              </div>
                              <span className="font-semibold text-sm">{log.username}</span>
                            </div>
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            {new Date(log.login_at).toLocaleDateString('pt-BR')}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            {new Date(log.login_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' })}
                          </td>
                          <td className="px-6 py-4 text-sm text-slate-600">
                            {log.logout_at ? new Date(log.logout_at).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) : 'Sessão Ativa'}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase border ${
                              log.current_status === 'online' ? 'bg-emerald-50 text-emerald-600 border-emerald-100' :
                              log.current_status === 'busy' ? 'bg-rose-50 text-rose-600 border-rose-100' :
                              log.current_status === 'meeting' ? 'bg-amber-50 text-amber-600 border-amber-100' :
                              'bg-slate-50 text-slate-400 border-slate-100'
                            }`}>
                              {log.current_status}
                            </span>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </motion.div>
            )}

            {activeTab === 'veo' && (
              <motion.div 
                key="veo"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-4xl mx-auto"
              >
                {!hasApiKey ? (
                  <div className="bg-white p-12 rounded-3xl border border-slate-200 shadow-sm text-center">
                    <div className="w-20 h-20 bg-amber-50 text-amber-600 rounded-full flex items-center justify-center mx-auto mb-6">
                      <AlertCircle size={40} />
                    </div>
                    <h3 className="text-2xl font-bold mb-2">Configuração Necessária</h3>
                    <p className="text-slate-500 mb-8 max-w-md mx-auto">
                      Para usar a animação de vídeo com Veo, você precisa selecionar uma chave de API paga do Google Cloud.
                    </p>
                    <button 
                      onClick={handleOpenKeyDialog}
                      className="bg-indigo-600 text-white px-8 py-3 rounded-2xl font-bold hover:bg-indigo-700 transition-colors shadow-xl shadow-indigo-100"
                    >
                      Selecionar Chave de API
                    </button>
                    <p className="mt-4 text-xs text-slate-400">
                      Saiba mais sobre faturamento em <a href="https://ai.google.dev/gemini-api/docs/billing" target="_blank" className="underline">ai.google.dev/gemini-api/docs/billing</a>
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                    <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm">
                      <h3 className="text-xl font-bold mb-4">1. Upload da Imagem</h3>
                      <div 
                        onClick={() => fileInputRef.current?.click()}
                        className={`aspect-video border-2 border-dashed rounded-2xl flex flex-col items-center justify-center cursor-pointer transition-all ${
                          veoImage ? 'border-indigo-600 bg-indigo-50/30' : 'border-slate-200 hover:border-indigo-400 hover:bg-slate-50'
                        }`}
                      >
                        {veoImage ? (
                          <img src={veoImage} alt="Preview" className="w-full h-full object-cover rounded-xl" referrerPolicy="no-referrer" />
                        ) : (
                          <>
                            <Upload className="text-slate-400 mb-2" size={32} />
                            <p className="text-sm font-medium text-slate-500">Clique para enviar uma foto</p>
                            <p className="text-xs text-slate-400 mt-1">PNG, JPG ou WEBP</p>
                          </>
                        )}
                        <input 
                          type="file" 
                          ref={fileInputRef} 
                          className="hidden" 
                          accept="image/*" 
                          onChange={handleImageUpload}
                        />
                      </div>
                      <button 
                        disabled={!veoImage || isGeneratingVideo}
                        onClick={generateVeoVideo}
                        className="w-full mt-6 bg-indigo-600 text-white py-4 rounded-2xl font-bold flex items-center justify-center gap-3 disabled:opacity-50 disabled:cursor-not-allowed hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100"
                      >
                        {isGeneratingVideo ? (
                          <>
                            <Loader2 className="animate-spin" size={20} />
                            Gerando Vídeo...
                          </>
                        ) : (
                          <>
                            <Play size={20} />
                            Gerar Animação
                          </>
                        )}
                      </button>
                      {veoProgress && (
                        <p className="text-xs text-center text-indigo-600 font-medium mt-4 animate-pulse">
                          {veoProgress}
                        </p>
                      )}
                    </div>

                    <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm flex flex-col">
                      <h3 className="text-xl font-bold mb-4">2. Resultado AI</h3>
                      <div className="flex-1 bg-slate-900 rounded-2xl overflow-hidden flex items-center justify-center min-h-[200px]">
                        {veoVideoUrl ? (
                          <video 
                            src={veoVideoUrl} 
                            controls 
                            autoPlay 
                            loop 
                            className="w-full h-full object-contain"
                          />
                        ) : (
                          <div className="text-center p-8">
                            <Video className="text-slate-700 mx-auto mb-4" size={48} />
                            <p className="text-slate-500 text-sm">O vídeo gerado aparecerá aqui após o processamento.</p>
                          </div>
                        )}
                      </div>
                      <div className="mt-6 p-4 bg-slate-50 rounded-2xl border border-slate-100">
                        <p className="text-xs text-slate-500 leading-relaxed">
                          <span className="font-bold text-indigo-600">Dica:</span> Use fotos de equipamentos técnicos, servidores ou ambientes de trabalho para melhores resultados na animação.
                        </p>
                      </div>
                    </div>
                  </div>
                )}
              </motion.div>
            )}

            {activeTab === 'account' && (
              <motion.div 
                key="account"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="max-w-2xl mx-auto bg-white p-8 rounded-3xl border border-slate-200 shadow-sm"
              >
                <form onSubmit={handleUpdateProfile} className="flex flex-col gap-6">
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nome Completo</label>
                      <input 
                        name="name" 
                        defaultValue={user.name}
                        required 
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">E-mail</label>
                      <input 
                        type="email"
                        name="email" 
                        defaultValue={user.email}
                        required 
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Setor</label>
                      <input 
                        name="sector" 
                        defaultValue={user.sector}
                        required 
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Usuário (não alterável)</label>
                      <input 
                        value={user.username}
                        disabled
                        className="w-full px-4 py-3 rounded-xl border border-slate-200 bg-slate-50 text-slate-400 cursor-not-allowed outline-none"
                      />
                    </div>
                  </div>

                  <div className="pt-6 border-t border-slate-100">
                    <h4 className="text-sm font-bold text-slate-900 mb-4">Alterar Senha</h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                      <div>
                        <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nova Senha</label>
                        <input 
                          type="password"
                          name="password" 
                          className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                          placeholder="Deixe em branco para manter"
                        />
                      </div>
                    </div>
                  </div>

                  <button 
                    type="submit"
                    className="w-full mt-4 bg-indigo-600 text-white py-4 rounded-2xl font-bold hover:bg-indigo-700 transition-all shadow-xl shadow-indigo-100"
                  >
                    Salvar Alterações
                  </button>
                </form>
              </motion.div>
            )}

            {activeTab === 'team' && (
              <motion.div 
                key="team"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-6"
              >
                {technicians.map(tech => (
                  <div key={tech.id} className="bg-white p-6 rounded-3xl border border-slate-200 shadow-sm hover:shadow-md transition-shadow">
                    <div className="flex items-start gap-4 mb-6">
                      <div className="w-16 h-16 rounded-2xl bg-indigo-50 text-indigo-600 flex items-center justify-center">
                        <User size={32} />
                      </div>
                      <div className="flex-1">
                        <div className="flex justify-between items-start">
                          <h4 className="text-xl font-bold text-slate-900">{tech.name}</h4>
                          <div className="flex items-center gap-1 bg-amber-50 text-amber-600 px-2 py-1 rounded-lg text-sm font-bold">
                            <Star size={14} fill="currentColor" /> {tech.satisfaction_score.toFixed(1)}
                          </div>
                        </div>
                        <p className="text-slate-500 text-sm flex items-center gap-2 mt-1">
                          <Briefcase size={14} /> {tech.role} • {tech.sector}
                        </p>
                        <p className="text-slate-500 text-sm flex items-center gap-2 mt-1">
                          <Award size={14} /> Especialidade: {tech.specialty}
                        </p>
                      </div>
                    </div>

                    <div className="grid grid-cols-4 gap-4 mb-6">
                      <div className="bg-slate-50 p-3 rounded-2xl text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Hoje</p>
                        <p className="text-xl font-bold text-indigo-600">{tech.stats.day}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Mês</p>
                        <p className="text-xl font-bold text-indigo-600">{tech.stats.month}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Trim.</p>
                        <p className="text-xl font-bold text-indigo-600">{tech.stats.quarter}</p>
                      </div>
                      <div className="bg-slate-50 p-3 rounded-2xl text-center">
                        <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Ano</p>
                        <p className="text-xl font-bold text-indigo-600">{tech.stats.year}</p>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                      <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                        <Clock size={14} /> 
                        Tempo de empresa: {Math.floor((new Date().getTime() - new Date(tech.hire_date).getTime()) / (1000 * 60 * 60 * 24 * 365))} anos
                      </div>
                      <div className="flex items-center gap-2 text-xs font-bold text-indigo-600">
                        <TrendingUp size={14} /> {tech.stats.month > 0 ? 'Desempenho Estável' : 'Sem dados'}
                      </div>
                    </div>
                  </div>
                ))}
              </motion.div>
            )}

            {activeTab === 'clients' && (
              <motion.div 
                key="clients"
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="grid grid-cols-1 lg:grid-cols-2 gap-6"
              >
                {clients.map(client => {
                  const hasSlaAlert = orders.some(o => 
                    o.customer_name === client.company_name && 
                    o.status === 'pending' && 
                    (new Date().getTime() - new Date(o.created_at).getTime()) / (1000 * 60 * 60) > client.max_response_time
                  );

                  return (
                    <div key={client.id} className={`bg-white p-6 rounded-3xl border shadow-sm hover:shadow-md transition-shadow ${hasSlaAlert ? 'border-rose-200 bg-rose-50/10' : 'border-slate-200'}`}>
                      <div className="flex items-start gap-4 mb-6">
                        <div className={`w-16 h-16 rounded-2xl flex items-center justify-center ${hasSlaAlert ? 'bg-rose-100 text-rose-600 animate-pulse' : 'bg-indigo-50 text-indigo-600'}`}>
                          <Building2 size={32} />
                        </div>
                        <div className="flex-1">
                          <div className="flex justify-between items-start">
                            <div>
                              <h4 className="text-xl font-bold text-slate-900">{client.company_name}</h4>
                              <p className="text-slate-500 text-sm flex items-center gap-2 mt-1">
                                <Briefcase size={14} /> {client.sector} • Rep: {client.representative_name}
                              </p>
                            </div>
                            <div className="flex flex-col items-end gap-2">
                              <div className="flex items-center gap-1 bg-amber-50 text-amber-600 px-2 py-1 rounded-lg text-sm font-bold">
                                <Star size={14} fill="currentColor" /> {client.satisfaction_score.toFixed(1)}
                              </div>
                              <PriorityBadge priority={client.priority} />
                            </div>
                          </div>
                          <p className="text-slate-500 text-sm flex items-center gap-2 mt-1">
                            <Mail size={14} /> {client.email}
                          </p>
                        </div>
                      </div>

                      {hasSlaAlert && (
                        <div className="mb-6 p-3 bg-rose-100 text-rose-700 rounded-xl flex items-center gap-3 border border-rose-200">
                          <ShieldAlert size={20} />
                          <p className="text-xs font-bold uppercase tracking-wider">Alerta de SLA: Tempo máximo de resposta excedido!</p>
                        </div>
                      )}

                      <div className="grid grid-cols-4 gap-4 mb-6">
                        <div className="bg-slate-50 p-3 rounded-2xl text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Hoje</p>
                          <p className="text-xl font-bold text-indigo-600">{client.stats.day}</p>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-2xl text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Mês</p>
                          <p className="text-xl font-bold text-indigo-600">{client.stats.month}</p>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-2xl text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Trim.</p>
                          <p className="text-xl font-bold text-indigo-600">{client.stats.quarter}</p>
                        </div>
                        <div className="bg-slate-50 p-3 rounded-2xl text-center">
                          <p className="text-[10px] font-bold text-slate-400 uppercase mb-1">Ano</p>
                          <p className="text-xl font-bold text-indigo-600">{client.stats.year}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between pt-4 border-t border-slate-100">
                        <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
                          <Clock size={14} /> 
                          Contrato: {Math.floor((new Date().getTime() - new Date(client.contract_start_date).getTime()) / (1000 * 60 * 60 * 24 * 30))} meses
                        </div>
                        <div className="text-xs font-bold text-slate-400">
                          SLA: {client.max_response_time}h
                        </div>
                      </div>
                    </div>
                  );
                })}
              </motion.div>
            )}
          </AnimatePresence>
        )}
      </main>

      {/* Modals */}
      <AnimatePresence>
        {isAddingOrder && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-indigo-600 text-white">
                <h3 className="text-xl font-bold">Nova Ordem de Serviço</h3>
                <p className="text-indigo-100 text-sm">Preencha os dados do cliente e do problema.</p>
              </div>
              <form onSubmit={handleAddOrder} className="p-6 flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nome do Cliente</label>
                  <input 
                    name="customer_name" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: João Silva"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Descrição do Problema</label>
                  <textarea 
                    name="description" 
                    required 
                    rows={3}
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all resize-none"
                    placeholder="Descreva o problema técnico..."
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Prioridade</label>
                  <select 
                    name="priority" 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none"
                  >
                    <option value="low">Baixa</option>
                    <option value="medium" selected>Média</option>
                    <option value="high">Alta</option>
                  </select>
                </div>
                <div className="flex gap-3 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setIsAddingOrder(false)}
                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-3 rounded-xl font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
                  >
                    Criar OS
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {isAddingSchedule && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-indigo-600 text-white">
                <h3 className="text-xl font-bold">Agendar Técnico</h3>
                <p className="text-indigo-100 text-sm">Selecione a OS e defina o horário da visita.</p>
              </div>
              <form onSubmit={handleAddSchedule} className="p-6 flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Ordem de Serviço</label>
                  <select 
                    name="service_order_id" 
                    required
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none"
                  >
                    {orders.filter(o => o.status !== 'completed').map(order => (
                      <option key={order.id} value={order.id}>
                        #{order.id} - {order.customer_name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nome do Técnico</label>
                  <input 
                    name="technician_name" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: Carlos Oliveira"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Data e Hora</label>
                  <input 
                    type="datetime-local"
                    name="scheduled_at" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
                <div className="flex gap-3 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setIsAddingSchedule(false)}
                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-3 rounded-xl font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
                  >
                    Agendar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {isAddingTechnician && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-indigo-600 text-white">
                <h3 className="text-xl font-bold">Novo Técnico</h3>
                <p className="text-indigo-100 text-sm">Cadastre um novo membro na equipe técnica.</p>
              </div>
              <form onSubmit={handleAddTechnician} className="p-6 flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nome Completo</label>
                  <input 
                    name="name" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: Carlos Oliveira"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Cargo</label>
                    <input 
                      name="role" 
                      required 
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      placeholder="Ex: Técnico N1"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Setor</label>
                    <input 
                      name="sector" 
                      required 
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      placeholder="Ex: Suporte"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Especialidade</label>
                  <input 
                    name="specialty" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: Redes, Hardware, Software"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Data de Contratação</label>
                  <input 
                    type="date"
                    name="hire_date" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
                <div className="flex gap-3 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setIsAddingTechnician(false)}
                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-3 rounded-xl font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
                  >
                    Cadastrar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {isAddingClient && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-indigo-600 text-white">
                <h3 className="text-xl font-bold">Novo Cliente</h3>
                <p className="text-indigo-100 text-sm">Cadastre uma nova empresa parceira.</p>
              </div>
              <form onSubmit={handleAddClient} className="p-6 flex flex-col gap-4 overflow-y-auto max-h-[70vh]">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nome da Empresa</label>
                  <input 
                    name="company_name" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Ex: Tech Solutions Ltda"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Setor de Atuação</label>
                    <input 
                      name="sector" 
                      required 
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      placeholder="Ex: Tecnologia"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Representante</label>
                    <input 
                      name="representative_name" 
                      required 
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      placeholder="Ex: Maria Souza"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">E-mail de Contato</label>
                  <input 
                    type="email"
                    name="email" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="contato@empresa.com"
                  />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Prioridade</label>
                    <select 
                      name="priority" 
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none"
                    >
                      <option value="low">Baixa</option>
                      <option value="medium" selected>Média</option>
                      <option value="high">Alta</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">SLA (Horas)</label>
                    <input 
                      type="number"
                      name="max_response_time" 
                      required 
                      min="1"
                      className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                      placeholder="Ex: 4"
                    />
                  </div>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Início do Contrato</label>
                  <input 
                    type="date"
                    name="contract_start_date" 
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                  />
                </div>
                <div className="flex gap-3 mt-4">
                  <button 
                    type="button" 
                    onClick={() => setIsAddingClient(false)}
                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-3 rounded-xl font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100"
                  >
                    Cadastrar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {isVerifyingPdf && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-sm rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-slate-900 text-white">
                <h3 className="text-xl font-bold">Acesso Restrito</h3>
                <p className="text-slate-400 text-sm">Insira sua senha para baixar a agenda gerencial.</p>
              </div>
              <form onSubmit={handlePdfAuth} className="p-6 flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Usuário</label>
                  <input 
                    type="text"
                    value={pdfUsername}
                    onChange={(e) => setPdfUsername(e.target.value)}
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all mb-4"
                    placeholder="Seu usuário ou 'admin'"
                  />
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Senha de Acesso</label>
                  <input 
                    type="password"
                    value={pdfPassword}
                    onChange={(e) => setPdfPassword(e.target.value)}
                    required 
                    className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all"
                    placeholder="Senha (admin123)"
                  />
                  {pdfError && <p className="text-rose-500 text-xs mt-2 font-bold">{pdfError}</p>}
                </div>
                <div className="flex gap-3 mt-2">
                  <button 
                    type="button" 
                    onClick={() => {
                      setIsVerifyingPdf(false);
                      setPdfUsername("");
                      setPdfPassword("");
                      setPdfError("");
                    }}
                    className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors"
                  >
                    Cancelar
                  </button>
                  <button 
                    type="submit"
                    className="flex-1 px-4 py-3 rounded-xl font-bold bg-slate-900 text-white hover:bg-slate-800 transition-colors shadow-lg"
                  >
                    Confirmar
                  </button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {isAddingRoom && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-indigo-600 text-white">
                <h3 className="text-xl font-bold">Nova Conversa</h3>
                <p className="text-indigo-100 text-sm">Crie uma sala pública ou privada.</p>
              </div>
              <form onSubmit={handleCreateRoom} className="p-6 flex flex-col gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Nome da Sala / Grupo</label>
                  <input name="name" required className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all" placeholder="Ex: Suporte Técnico" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Tipo</label>
                    <select name="type" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none">
                      <option value="public">Pública</option>
                      <option value="private">Privada</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Categoria</label>
                    <select name="is_group" className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all appearance-none">
                      <option value="0">Reunião (24h)</option>
                      <option value="1">Grupo (Anual)</option>
                    </select>
                  </div>
                </div>
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100">
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Confirme sua Senha</label>
                  <p className="text-[10px] text-slate-400 mb-2">Necessário para gerar o código de acesso em salas privadas.</p>
                  <input type="password" name="password" required className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all" placeholder="Sua senha atual" />
                </div>
                <div className="flex gap-3 mt-2">
                  <button type="button" onClick={() => setIsAddingRoom(false)} className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors">Cancelar</button>
                  <button type="submit" className="flex-1 px-4 py-3 rounded-xl font-bold bg-indigo-600 text-white hover:bg-indigo-700 transition-colors shadow-lg shadow-indigo-100">Criar Sala</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}

        {isJoiningRoom && roomToJoin && (
          <div className="fixed inset-0 bg-black/40 backdrop-blur-sm z-50 flex items-center justify-center p-4">
            <motion.div 
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.9 }}
              className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden"
            >
              <div className="p-6 bg-amber-600 text-white">
                <h3 className="text-xl font-bold">Entrar em Sala Privada</h3>
                <p className="text-amber-100 text-sm">Esta sala requer um código de acesso.</p>
              </div>
              <form onSubmit={handleJoinRoom} className="p-6 flex flex-col gap-4">
                <div className="p-4 bg-amber-50 rounded-2xl border border-amber-100">
                  <p className="text-sm font-bold text-amber-800 mb-1">{roomToJoin.name}</p>
                  <p className="text-xs text-amber-600">Criada por: {roomToJoin.creator_name}</p>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Código de Acesso</label>
                  <input name="access_code" required className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all font-mono tracking-widest" placeholder="ABC123" />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-400 uppercase mb-1">Sua Senha</label>
                  <input type="password" name="password" required className="w-full px-4 py-3 rounded-xl border border-slate-200 focus:ring-2 focus:ring-indigo-500 outline-none transition-all" placeholder="Sua senha atual" />
                </div>
                <div className="flex gap-3 mt-2">
                  <button type="button" onClick={() => { setIsJoiningRoom(false); setRoomToJoin(null); }} className="flex-1 px-4 py-3 rounded-xl font-bold text-slate-500 hover:bg-slate-100 transition-colors">Cancelar</button>
                  <button type="submit" className="flex-1 px-4 py-3 rounded-xl font-bold bg-amber-600 text-white hover:bg-amber-700 transition-colors shadow-lg shadow-amber-100">Entrar na Sala</button>
                </div>
              </form>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
