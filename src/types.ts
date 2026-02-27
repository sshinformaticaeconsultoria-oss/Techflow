export interface User {
  id: number;
  name: string;
  username: string;
  email?: string;
  sector?: string;
}

export interface Technician {
  id: number;
  name: string;
  role: string;
  sector: string;
  specialty: string;
  hire_date: string;
  satisfaction_score: number;
  stats: {
    day: number;
    month: number;
    quarter: number;
    year: number;
  };
}

export interface Client {
  id: number;
  company_name: string;
  sector: string;
  representative_name: string;
  email: string;
  priority: 'low' | 'medium' | 'high';
  max_response_time: number;
  contract_start_date: string;
  satisfaction_score: number;
  stats: {
    day: number;
    month: number;
    quarter: number;
    year: number;
  };
}

export interface ChatRoom {
  id: number;
  name: string;
  type: 'public' | 'private';
  is_group: boolean;
  creator_id: number;
  creator_name: string;
  access_code?: string;
  expires_at?: string;
  created_at: string;
}

export interface Message {
  id: number;
  room_id: number;
  sender_id: number;
  sender_name: string;
  content: string;
  created_at: string;
}

export interface AccessLog {
  id: number;
  user_id: number;
  username: string;
  login_at: string;
  logout_at: string | null;
  status: string;
  current_status: string;
}

export interface UserStatus {
  id: number;
  username: string;
  status: 'online' | 'offline' | 'busy' | 'meeting';
  last_seen: string | null;
}

export interface ServiceOrder {
  id: number;
  customer_name: string;
  description: string;
  status: 'pending' | 'in_progress' | 'completed' | 'cancelled';
  priority: 'low' | 'medium' | 'high';
  created_at: string;
}

export interface Schedule {
  id: number;
  service_order_id: number;
  technician_name: string;
  scheduled_at: string;
  customer_name?: string;
}
