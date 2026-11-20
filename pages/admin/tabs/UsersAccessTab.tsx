import React, { useState, useEffect } from 'react';
import { 
  Users, Search, ShieldCheck, Lock, LogOut, 
  CheckCircle2, XCircle, Smartphone, KeyRound, AlertCircle, RotateCcw 
} from 'lucide-react';
import { User, UserRole, AdminRole } from '../../../types';
import { db } from '../../../services/db';

interface UsersAccessTabProps {
  showToast: (text: string, type?: 'success' | 'info' | 'error') => void;
}

export const UsersAccessTab: React.FC<UsersAccessTabProps> = ({ showToast }) => {
  const [users, setUsers] = useState<any[]>([]);
  const [search, setSearch] = useState('');
  const [roleFilter, setRoleFilter] = useState('ALL');
  const [loading, setLoading] = useState(true);

  const loadUsers = async () => {
    setLoading(true);
    try {
      const allUsers = await db.getUsers(undefined, true);
      setUsers(allUsers);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    setLoading(true);
    const unsub = db.subscribeToUsers((allUsers) => {
      setUsers(allUsers);
      setLoading(false);
    }, undefined, true);
    return () => unsub();
  }, []);

  const filteredUsers = users.filter(u => {
    const q = search.toLowerCase();
    const matchSearch = search === '' || 
      (u.name && u.name.toLowerCase().includes(q)) ||
      (u.email && u.email.toLowerCase().includes(q)) ||
      (u.organizationId && u.organizationId.toLowerCase().includes(q));

    const matchRole = roleFilter === 'ALL' || u.role === roleFilter;
    return matchSearch && matchRole;
  });

  const handleToggleStatus = async (u: any) => {
    const newStatus = u.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    try {
      await db.updateUser(u.id, { status: newStatus } as any);
      showToast(`User ${u.name} status updated to ${newStatus}.`, 'info');
    } catch (e) {
      console.error(e);
      showToast(`Failed to update status for ${u.name}.`, 'error');
    }
  };

  return (
    <div className="space-y-6">
      {/* Control Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-col md:flex-row items-center justify-between gap-3 text-xs">
        <input
          type="text"
          value={search}
          onChange={e => setSearch(e.target.value)}
          placeholder="Search by name, email, or organization tenant ID..."
          className="w-full md:w-80 px-3 py-2 bg-slate-50 border border-slate-200 rounded-lg text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
        />

        <div className="flex items-center gap-2 w-full md:w-auto">
          <select
            value={roleFilter}
            onChange={e => setRoleFilter(e.target.value)}
            className="bg-slate-50 border border-slate-200 rounded-lg px-2.5 py-2 font-semibold text-slate-700"
          >
            <option value="ALL">All Roles</option>
            <option value="PLATFORM_OWNER">Platform Owner</option>
            <option value="SUPER_ADMIN">Super Admin</option>
            <option value="SECURITY_ADMIN">Security Admin</option>
            <option value="FINANCE_ADMIN">Finance Admin</option>
            <option value="COMPANY_HR">Company HR</option>
            <option value="COLLEGE_ADMIN">College Admin</option>
            <option value="TRAINER">Trainer</option>
            <option value="STUDENT">Student</option>
          </select>

          <button
            onClick={loadUsers}
            className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold rounded-lg transition-colors"
          >
            Refresh
          </button>
        </div>
      </div>

      {/* Users Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <span className="font-bold text-xs text-slate-900 uppercase tracking-wider">
            Directory Users ({filteredUsers.length})
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50/70 border-b border-slate-200 text-slate-500 font-bold uppercase tracking-wider text-[10px]">
              <tr>
                <th className="py-3 px-4">User & Email</th>
                <th className="py-3 px-4">Assigned Role</th>
                <th className="py-3 px-4">Organization Tenant</th>
                <th className="py-3 px-4">MFA State</th>
                <th className="py-3 px-4">Account Status</th>
                <th className="py-3 px-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredUsers.map(u => {
                const isSuspended = u.status === 'SUSPENDED';
                return (
                  <tr key={u.id} className="hover:bg-slate-50/60 transition-colors">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-2.5">
                        <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center font-bold text-xs">
                          {u.name?.charAt(0) || 'U'}
                        </div>
                        <div>
                          <span className="font-bold text-slate-900 block">{u.name}</span>
                          <span className="text-[11px] text-slate-400 block">{u.email}</span>
                        </div>
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-slate-100 text-slate-700 border border-slate-200">
                        {u.role}
                      </span>
                    </td>

                    <td className="py-3 px-4 font-mono text-[11px] text-slate-500">
                      {u.organizationId || 'org_heal_bharat'}
                    </td>

                    <td className="py-3 px-4">
                      <span className="inline-flex items-center gap-1 text-emerald-600 font-semibold text-[11px]">
                        <Smartphone className="w-3 h-3" /> Enforced
                      </span>
                    </td>

                    <td className="py-3 px-4">
                      <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${
                        isSuspended ? 'bg-red-50 text-red-700 border border-red-200' : 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                      }`}>
                        {isSuspended ? 'SUSPENDED' : 'ACTIVE'}
                      </span>
                    </td>

                    <td className="py-3 px-4 text-right">
                      <button
                        onClick={() => handleToggleStatus(u)}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold transition-colors ${
                          isSuspended ? 'bg-blue-600 hover:bg-blue-700 text-white' : 'bg-red-50 hover:bg-red-100 text-red-700'
                        }`}
                      >
                        {isSuspended ? 'Reactivate' : 'Suspend'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

export default UsersAccessTab;
