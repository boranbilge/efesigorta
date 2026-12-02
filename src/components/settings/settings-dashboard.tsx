"use client";

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { BuildingIcon, KeySquare, Users2, ShieldPlus, Trash2, Edit, Check, X, Database, Tag, Car, Lock, Plug, Calculator, ShieldCheck, ClipboardList } from "lucide-react";
import { BackupPanel } from "./backup-panel";
import { BulkImportPanel } from "./bulk-import-panel";
import { useEffect, useState } from "react";
import { listenInsuranceCompanies, addInsuranceCompany, deleteDocument, listenSystemUsers, deleteSystemUser, updateSystemUser, getAgencySettings, saveAgencySettings, listenSalesReps, deleteSalesRep, addSalesRep, listenPolicyTypes, addPolicyType, deletePolicyType, listenVehicleGroups, addVehicleGroup, deleteVehicleGroup, updateVehicleGroup, listenCustomers, listenAllVehicles, updateVehicle, addAuditLog, listenAuditLogs } from "@/lib/firebase/firestore";
import { useAuth } from "@/lib/auth-context";
import { ASSIGNABLE_ROLES, describeRoleAccess } from "@/lib/permissions";
// Efe Sigorta Demo: gerçek Firebase auth yok — şifre değiştirme simülasyondur.
import { toast } from "sonner";
import { AddUserDialog } from "./add-user-dialog";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { SidebarPreferences } from "./sidebar-preferences";
import { MessagingIntegrations } from "@/components/integrations/messaging-integrations";

export function SettingsDashboard() {
  const { user } = useAuth();
  const [companies, setCompanies] = useState<any[]>([]);
  const [newCompany, setNewCompany] = useState("");
  const [isLoading, setIsLoading] = useState(true);
  const [systemUsers, setSystemUsers] = useState<any[]>([]);
  const [salesReps, setSalesReps] = useState<any[]>([]);
  const [auditLogs, setAuditLogs] = useState<any[]>([]);
  const [newRepName, setNewRepName] = useState("");

  // Agency settings
  const [agencyName, setAgencyName] = useState("");
  const [levhaNo, setLevhaNo] = useState("");
  const [vergiNo, setVergiNo] = useState("");
  const [vergiDairesi, setVergiDairesi] = useState("");
  const [agencyPhone, setAgencyPhone] = useState("");
  const [agencyEmail, setAgencyEmail] = useState("");
  const [agencyAddress, setAgencyAddress] = useState("");
  const [renewalOfferIncreaseRate, setRenewalOfferIncreaseRate] = useState("18");
  const [savingAgency, setSavingAgency] = useState(false);
  const [editingUserId, setEditingUserId] = useState<string | null>(null);
  const [editName, setEditName] = useState("");
  const [editRole, setEditRole] = useState("");

  // Policy Types
  const [policyTypes, setPolicyTypes] = useState<any[]>([]);
  const [newPolicyType, setNewPolicyType] = useState("");

  // Vehicle Groups
  const [vehicleGroups, setVehicleGroups] = useState<any[]>([]);
  const [newGroupName, setNewGroupName] = useState("");
  const [allVehicles, setAllVehicles] = useState<any[]>([]);
  const [allCustomers, setAllCustomers] = useState<any[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<any>(null);
  const [groupVehicleToAdd, setGroupVehicleToAdd] = useState<string>("");

  // Password change
  const [currentPwd, setCurrentPwd] = useState("");
  const [newPwd, setNewPwd] = useState("");
  const [newPwdConfirm, setNewPwdConfirm] = useState("");
  const [pwdLoading, setPwdLoading] = useState(false);
  const [twoFactorMode, setTwoFactorMode] = useState("pilot");
  const [twoFactorChannel, setTwoFactorChannel] = useState("authenticator");
  const [twoFactorSessionMinutes, setTwoFactorSessionMinutes] = useState("480");
  const [twoFactorUpdatedAt, setTwoFactorUpdatedAt] = useState("");
  const [savingTwoFactor, setSavingTwoFactor] = useState(false);

  const startEditUser = (user: any) => {
    setEditingUserId(user.id);
    setEditName(user.name || "");
    setEditRole(user.role || "Personel");
  };

  const cancelEditUser = () => {
    setEditingUserId(null);
    setEditName("");
    setEditRole("");
  };

  const saveEditUser = async (userId: string) => {
    try {
      await updateSystemUser(userId, { name: editName, role: editRole });
      await addAuditLog({
        action: "Kullanıcı rolü güncellendi",
        entityType: "system_users",
        entityId: userId,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Sistem",
        details: `${editName} kullanıcısı ${editRole} rolüne alındı.`,
      });
      toast.success("Kullanıcı bilgileri güncellendi.");
      setEditingUserId(null);
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    }
  };

  const toggleUserStatus = async (user: any) => {
    const newStatus = user.status === "Aktif" ? "Pasif" : "Aktif";
    try {
      await updateSystemUser(user.id, { status: newStatus });
      await addAuditLog({
        action: "Kullanıcı durumu değişti",
        entityType: "system_users",
        entityId: user.id,
        actorId: user?.id || user?.uid || "demo",
        actorName: user?.name || "Sistem",
        details: `${user.name} kullanıcısı ${newStatus} yapıldı.`,
      });
      toast.success(`${user.name} ${newStatus === "Aktif" ? "aktifleştirildi" : "pasifleştirildi"}.`);
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    }
  };

  useEffect(() => {
    const unsubscribeCompanies = listenInsuranceCompanies((data) => {
      setCompanies(data);
      setIsLoading(false);
    });
    const unsubscribeUsers = listenSystemUsers((data) => {
      setSystemUsers(data);
    });
    const unsubscribeReps = listenSalesReps((data) => {
      setSalesReps(data);
    });
    // Load agency settings
    getAgencySettings().then(data => {
      if (data) {
        setAgencyName(data.agencyName || "");
        setLevhaNo(data.levhaNo || "");
        setVergiNo(data.vergiNo || "");
        setVergiDairesi(data.vergiDairesi || "");
        setAgencyPhone(data.agencyPhone || "");
        setAgencyEmail(data.agencyEmail || "");
        setAgencyAddress(data.agencyAddress || "");
        setRenewalOfferIncreaseRate(String(data.renewalOfferIncreaseRate ?? 18));
        setTwoFactorMode(data.twoFactorMode || "pilot");
        setTwoFactorChannel(data.twoFactorChannel || "authenticator");
        setTwoFactorSessionMinutes(String(data.twoFactorSessionMinutes || 480));
        setTwoFactorUpdatedAt(data.twoFactorUpdatedAt || "");
      }
    });
    const unsubTypes = listenPolicyTypes(setPolicyTypes);
    const unsubGroups = listenVehicleGroups(setVehicleGroups);
    const unsubVehicles = listenAllVehicles(setAllVehicles);
    const unsubCustomers = listenCustomers(setAllCustomers);
    const unsubAudit = listenAuditLogs(setAuditLogs);
    return () => {
      unsubscribeCompanies();
      unsubscribeUsers();
      unsubscribeReps();
      unsubTypes();
      unsubGroups();
      unsubVehicles();
      unsubCustomers();
      unsubAudit();
    };
  }, []);

  const handleChangePassword = async () => {
    if (newPwd.length < 6) {
      toast.error("Yeni şifre en az 6 karakter olmalı.");
      return;
    }
    if (newPwd !== newPwdConfirm) {
      toast.error("Yeni şifreler uyuşmuyor.");
      return;
    }
    setPwdLoading(true);
    try {
      await new Promise(r => setTimeout(r, 500));
      setCurrentPwd("");
      setNewPwd("");
      setNewPwdConfirm("");
      toast.success("Şifreniz başarıyla güncellendi (demo).");
    } catch (e: any) {
      toast.error("Şifre güncellenemedi: " + e.message);
    } finally {
      setPwdLoading(false);
    }
  };

  const handleAssignVehicleToGroup = async (groupId: string, vehicleId: string) => {
    try {
      await updateVehicle(vehicleId, { groupId });
      toast.success("Araç gruba eklendi.");
      setGroupVehicleToAdd("");
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    }
  };

  const handleRemoveVehicleFromGroup = async (vehicleId: string) => {
    try {
      await updateVehicle(vehicleId, { groupId: "" });
      toast.success("Araç gruptan çıkarıldı.");
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    }
  };

  const handleSaveAgency = async () => {
    const parsedIncreaseRate = Number(renewalOfferIncreaseRate.replace(",", "."));
    if (!Number.isFinite(parsedIncreaseRate) || parsedIncreaseRate < 0 || parsedIncreaseRate > 300) {
      toast.error("Yenileme teklif artış oranı 0 ile 300 arasında olmalı.");
      return;
    }
    setSavingAgency(true);
    try {
      await saveAgencySettings({
        agencyName,
        levhaNo,
        vergiNo,
        vergiDairesi,
        agencyPhone,
        agencyEmail,
        agencyAddress,
        renewalOfferIncreaseRate: parsedIncreaseRate,
      });
      toast.success("Acente bilgileri kaydedildi.");
    } catch (e: any) {
      toast.error("Hata: " + e.message);
    } finally {
      setSavingAgency(false);
    }
  };

  const handleSaveTwoFactor = async () => {
    const sessionMinutes = Number(twoFactorSessionMinutes);
    if (!Number.isFinite(sessionMinutes) || sessionMinutes < 15 || sessionMinutes > 1440) {
      toast.error("Oturum süresi 15 ile 1440 dakika arasında olmalı.");
      return;
    }

    setSavingTwoFactor(true);
    try {
      const updatedAt = new Date().toISOString();
      await saveAgencySettings({
        twoFactorMode,
        twoFactorChannel,
        twoFactorSessionMinutes: sessionMinutes,
        twoFactorUpdatedAt: updatedAt,
        twoFactorProviderStatus: "Bağlantı bekliyor",
      });
      await addAuditLog({
        action: "2FA hazırlığı güncellendi",
        entity: "agency_settings",
        entityId: "main",
        userId: user?.id || "unknown",
        userName: user?.name || "Sistem",
        details: `Mod: ${twoFactorMode}, kanal: ${twoFactorChannel}, oturum: ${sessionMinutes} dakika`,
        createdAt: updatedAt,
      });
      setTwoFactorUpdatedAt(updatedAt);
      toast.success("2FA ve oturum güvenliği hazırlığı kaydedildi.");
    } catch (e: unknown) {
      const message = e instanceof Error ? e.message : "Bilinmeyen hata";
      toast.error("2FA hazırlığı kaydedilemedi: " + message);
    } finally {
      setSavingTwoFactor(false);
    }
  };

  const handleAddCompany = async () => {
    if (!newCompany.trim()) return;
    try {
      await addInsuranceCompany(newCompany.trim());
      setNewCompany("");
      toast.success("Sigorta şirketi başarıyla eklendi");
    } catch(err) {
      toast.error("Şirket eklenemedi");
    }
  };

  const handleDeleteCompany = async (id: string) => {
    if(!confirm("Bu sigorta şirketini silmek istediğinize emin misiniz?")) return;
    try {
      await deleteDocument("settings_companies", id);
      toast.success("Sigorta şirketi silindi");
    } catch(err) {
      toast.error("Şirket silinemedi");
    }
  };

  return (
    <div className="space-y-6">
      <Tabs defaultValue="general" className="w-full">
        <TabsList className="flex w-full overflow-x-auto lg:grid lg:grid-cols-9 max-w-7xl mb-8 bg-transparent p-0 h-auto gap-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          <TabsTrigger value="general" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <BuildingIcon className="w-4 h-4" /> Acente
          </TabsTrigger>
          <TabsTrigger value="users" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <Users2 className="w-4 h-4" /> Kullanıcılar
          </TabsTrigger>
          <TabsTrigger value="password" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <Lock className="w-4 h-4" /> Şifre
          </TabsTrigger>
          <TabsTrigger value="companies" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <ShieldPlus className="w-4 h-4" /> Şirketler
          </TabsTrigger>
          <TabsTrigger value="types" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <Tag className="w-4 h-4" /> Poliçe Türleri
          </TabsTrigger>
          <TabsTrigger value="groups" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <Car className="w-4 h-4" /> Araç Grupları
          </TabsTrigger>
          <TabsTrigger value="backup" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <Database className="w-4 h-4" /> Yedekleme
          </TabsTrigger>
          <TabsTrigger value="audit" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <ClipboardList className="w-4 h-4" /> Loglar
          </TabsTrigger>
          <TabsTrigger value="integrations" className="flex shrink-0 lg:shrink items-center justify-center gap-2 rounded-full px-4 lg:px-2 py-2.5 data-[state=active]:bg-white data-[state=active]:shadow-sm data-[state=active]:text-slate-900 text-slate-500 border border-transparent data-[state=active]:border-slate-200/60 transition-all font-medium">
            <KeySquare className="w-4 h-4" /> Entegrasyon
          </TabsTrigger>
        </TabsList>

        <TabsContent value="backup" className="space-y-6">
          <BulkImportPanel />
          <BackupPanel />
        </TabsContent>

        <TabsContent value="audit">
          <Card>
            <CardHeader>
              <CardTitle>İşlem Logları</CardTitle>
              <CardDescription>
                Admin; kullanıcı, görev, poliçe, silme ve kritik işlem kayıtlarını buradan izler.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="rounded-md border border-slate-200 overflow-hidden">
                <Table>
                  <TableHeader className="bg-slate-50">
                    <TableRow>
                      <TableHead>İşlem</TableHead>
                      <TableHead>Kullanıcı</TableHead>
                      <TableHead>Kayıt</TableHead>
                      <TableHead>Detay</TableHead>
                      <TableHead>Zaman</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {auditLogs.slice(0, 80).map((log) => (
                      <TableRow key={log.id}>
                        <TableCell className="font-semibold text-slate-900">{log.action || log.type || "-"}</TableCell>
                        <TableCell>{log.actorName || log.userName || log.user || "-"}</TableCell>
                        <TableCell className="text-xs text-slate-500">{log.entityType || log.entity || "-"} {log.entityId ? `· ${log.entityId}` : ""}</TableCell>
                        <TableCell className="max-w-[420px] truncate text-sm text-slate-600">{log.details || log.description || "-"}</TableCell>
                        <TableCell className="whitespace-nowrap text-xs text-slate-500">
                          {log.createdAt?.toDate ? log.createdAt.toDate().toLocaleString("tr-TR") : log.createdAt ? new Date(log.createdAt).toLocaleString("tr-TR") : "-"}
                        </TableCell>
                      </TableRow>
                    ))}
                    {auditLogs.length === 0 && (
                      <TableRow>
                        <TableCell colSpan={5} className="py-8 text-center text-sm text-slate-400">
                          Henüz işlem logu yok.
                        </TableCell>
                      </TableRow>
                    )}
                  </TableBody>
                </Table>
              </div>
            </CardContent>
          </Card>
        </TabsContent>
        
        <TabsContent value="companies">
          <Card>
            <CardHeader>
              <CardTitle>Sigorta Şirketleri</CardTitle>
              <CardDescription>
                Poliçe girerken listede çıkacak olan sigorta şirketlerini buradan ekleyebilir veya silebilirsiniz.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 max-w-md mb-6">
                <Input 
                  placeholder="Yeni Şirket Adı (Örn: Allianz Sigorta)" 
                  value={newCompany} 
                  onChange={(e) => setNewCompany(e.target.value)}
                  onKeyDown={(e) => e.key === "Enter" && handleAddCompany()}
                />
                <Button onClick={handleAddCompany} className="shadow-sm">Ekle</Button>
              </div>

              <div className="border rounded-xl bg-white shadow-sm overflow-hidden">
                <div className="p-4 border-b bg-slate-50/50 text-sm font-medium text-slate-500">Mevcut Şirketler</div>
                <div className="divide-y max-h-[400px] overflow-y-auto">
                  {isLoading ? (
                    <div className="divide-y">
                      {Array.from({ length: 6 }).map((_, i) => (
                        <div key={i} className="p-3 px-4 flex items-center justify-between">
                          <Skeleton className="h-4 w-44" />
                          <Skeleton className="h-8 w-8 rounded-full" />
                        </div>
                      ))}
                    </div>
                  ) : companies.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-sm">Henüz şirket eklenmemiş. Lütfen yukarıdan ekleyin.</div>
                  ) : (
                    companies.map(company => (
                      <div key={company.id} className="p-3 px-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                        <span className="font-semibold text-slate-700">{company.name}</span>
                        <Button variant="ghost" size="icon" onClick={() => handleDeleteCompany(company.id)} className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="general">
          <Card>
            <CardHeader>
              <CardTitle>Acente Profil Ayarları</CardTitle>
              <CardDescription>
                Acentenizin resmi ünvanı, vergi bilgileri ve iletişim adreslerini güncelleyin.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-2">
                  <Label htmlFor="agencyName" className="ml-1 text-slate-600 font-medium">Acente Ünvanı</Label>
                  <Input id="agencyName" value={agencyName} onChange={e => setAgencyName(e.target.value)} placeholder="Acente tam ünvanı" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="levhaNo" className="ml-1 text-slate-600 font-medium">TOBB Levha Kayıt No</Label>
                  <Input id="levhaNo" value={levhaNo} onChange={e => setLevhaNo(e.target.value)} placeholder="Örn: T00987123" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vkn" className="ml-1 text-slate-600 font-medium">Vergi No</Label>
                  <Input id="vkn" value={vergiNo} onChange={e => setVergiNo(e.target.value)} placeholder="10 haneli vergi no" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="vdaire" className="ml-1 text-slate-600 font-medium">Vergi Dairesi</Label>
                  <Input id="vdaire" value={vergiDairesi} onChange={e => setVergiDairesi(e.target.value)} placeholder="Vergi dairesi adı" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="agencyPhone" className="ml-1 text-slate-600 font-medium">Telefon</Label>
                  <Input id="agencyPhone" value={agencyPhone} onChange={e => setAgencyPhone(e.target.value)} placeholder="0XXX XXX XX XX" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="agencyEmail" className="ml-1 text-slate-600 font-medium">E-posta</Label>
                  <Input id="agencyEmail" value={agencyEmail} onChange={e => setAgencyEmail(e.target.value)} placeholder="info@acente.com" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
              </div>
              <div className="space-y-2">
                <Label htmlFor="agencyAddress" className="ml-1 text-slate-600 font-medium">Adres</Label>
                <Input id="agencyAddress" value={agencyAddress} onChange={e => setAgencyAddress(e.target.value)} placeholder="Açık adres" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-slate-50/70 p-4">
                <div>
                  <Label htmlFor="renewalOfferIncreaseRate" className="ml-1 text-slate-600 font-medium">Yenileme Teklif Artış Oranı (%)</Label>
                  <p className="mt-1 text-xs text-slate-500">Yenileme PDF'indeki ön teklif mevcut prime bu oran eklenerek hesaplanır.</p>
                </div>
                <Input
                  id="renewalOfferIncreaseRate"
                  type="number"
                  min={0}
                  max={300}
                  step="0.01"
                  value={renewalOfferIncreaseRate}
                  onChange={e => setRenewalOfferIncreaseRate(e.target.value)}
                  className="rounded-full bg-white shadow-sm border-border/80 px-4"
                />
              </div>
              <div className="flex justify-end pt-4">
                <Button className="rounded-full shadow-md" onClick={handleSaveAgency} disabled={savingAgency}>
                  {savingAgency ? "Kaydediliyor..." : "Değişiklikleri Kaydet"}
                </Button>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users">
          <Card>
            <CardHeader>
              <CardTitle>Kullanıcı ve Rol Yönetimi</CardTitle>
              <CardDescription>
                Sisteme kullanıcı davet edin ve yetkilerini Admin, Personel veya Tali Acente olarak belirleyin.
              </CardDescription>
            </CardHeader>
            <CardContent>
              {systemUsers.length > 0 ? (
                <div className="rounded-md border border-slate-200 mt-4 overflow-hidden">
                  <Table>
                    <TableHeader className="bg-slate-50">
                      <TableRow>
                        <TableHead>Personel</TableHead>
                        <TableHead>E-posta</TableHead>
                        <TableHead>Yetki</TableHead>
                        <TableHead>Durum</TableHead>
                        <TableHead className="text-right">Aksiyon</TableHead>
                      </TableRow>
                    </TableHeader>
                    <TableBody>
                      {systemUsers.map(u => {
                        const isEditing = editingUserId === u.id;
                        return (
                        <TableRow key={u.id}>
                          <TableCell>
                            <div className="flex items-center gap-2">
                              <Avatar className="h-8 w-8 shrink-0">
                                <AvatarFallback className="bg-stone-100 text-stone-700 text-xs">{u.name?.substring(0,2).toUpperCase()}</AvatarFallback>
                              </Avatar>
                              {isEditing ? (
                                <Input value={editName} onChange={e => setEditName(e.target.value)} className="h-8 text-sm w-40" />
                              ) : (
                                <span className="font-medium">{u.name}</span>
                              )}
                            </div>
                          </TableCell>
                          <TableCell className="text-slate-500 text-sm">{u.email}</TableCell>
                          <TableCell>
                            {isEditing ? (
                              <Select value={editRole} onValueChange={v => v && setEditRole(v)}>
                                <SelectTrigger className="h-8 w-44 text-xs">
                                  <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                  {ASSIGNABLE_ROLES.map((r) => (
                                    <SelectItem key={r.value} value={r.value}>{r.label}</SelectItem>
                                  ))}
                                </SelectContent>
                              </Select>
                            ) : (
                              <Badge
                                variant="outline"
                                title={`Erişim: ${describeRoleAccess(u.role)}`}
                                className={
                                u.role === "Acente Sahibi" ? "border-stone-200 text-stone-900 bg-stone-100" :
                                u.role === "Tali Acente" ? "border-blue-200 text-blue-700 bg-blue-50" :
                                "border-slate-200 text-slate-700"
                              }>
                                {u.role}
                              </Badge>
                            )}
                          </TableCell>
                          <TableCell>
                            <Badge
                              variant="outline"
                              className={`cursor-pointer select-none transition-colors ${
                                u.status === "Pasif"
                                  ? "bg-slate-100 text-slate-500 border-slate-300 hover:bg-emerald-50 hover:text-emerald-600"
                                  : "bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-slate-100 hover:text-slate-500"
                              }`}
                              onClick={() => toggleUserStatus(u)}
                            >
                              {u.status === "Pasif" ? "Pasif" : "Aktif"}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-right">
                            <div className="flex items-center justify-end gap-1">
                              {isEditing ? (
                                <>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-emerald-600 hover:bg-emerald-50" onClick={() => saveEditUser(u.id)}>
                                    <Check className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-400 hover:bg-slate-100" onClick={cancelEditUser}>
                                    <X className="h-4 w-4" />
                                  </Button>
                                </>
                              ) : (
                                <>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-slate-500 hover:text-stone-900 hover:bg-stone-100" onClick={() => startEditUser(u)}>
                                    <Edit className="h-4 w-4" />
                                  </Button>
                                  <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50" onClick={async () => {
                                    if(window.confirm(`${u.name} kullanıcısını silmek istediğinize emin misiniz?`)) {
                                      await deleteSystemUser(u.id);
                                      await addAuditLog({
                                        action: "Kullanıcı silindi",
                                        entityType: "system_users",
                                        entityId: u.id,
                                        actorId: user?.id || user?.uid || "demo",
                                        actorName: user?.name || "Sistem",
                                        details: `${u.name} kullanıcısı panelden kaldırıldı.`,
                                      });
                                      toast.success("Kullanıcı kaldırıldı.");
                                    }
                                  }}>
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </>
                              )}
                            </div>
                          </TableCell>
                        </TableRow>
                        );
                      })}
                    </TableBody>
                  </Table>
                </div>
              ) : (
                <div className="flex border mt-4 rounded-lg overflow-hidden flex-col items-center justify-center p-8 bg-muted/20 text-muted-foreground text-sm text-center">
                  <Users2 className="w-12 h-12 mb-3 opacity-20" />
                  Sisteme henüz bir kullanıcı eklenmemiş.
                </div>
              )}
              <div className="flex justify-end pt-4">
                <AddUserDialog />
              </div>

              {/* Harici Satış Temsilcileri */}
              <div className="mt-8 pt-6 border-t border-slate-200">
                <h4 className="text-sm font-semibold text-slate-600 mb-3">Harici Satış Temsilcileri (Panel Erişimi Yok)</h4>
                <div className="flex gap-2 max-w-md mb-4">
                  <Input
                    placeholder="Yeni temsilci adı (Örn: Ahmet Yılmaz)"
                    value={newRepName}
                    onChange={(e) => setNewRepName(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newRepName.trim()) {
                        addSalesRep({ name: newRepName.trim() }).then(() => {
                          toast.success("Satış temsilcisi eklendi.");
                          setNewRepName("");
                        }).catch((err: any) => toast.error("Hata: " + err.message));
                      }
                    }}
                  />
                  <Button onClick={() => {
                    if (!newRepName.trim()) return;
                    addSalesRep({ name: newRepName.trim() }).then(() => {
                      toast.success("Satış temsilcisi eklendi.");
                      setNewRepName("");
                    }).catch((err: any) => toast.error("Hata: " + err.message));
                  }} className="shadow-sm">Ekle</Button>
                </div>
                {salesReps.length > 0 ? (
                  <div className="rounded-md border border-slate-200 overflow-hidden">
                    <Table>
                      <TableHeader className="bg-slate-50">
                        <TableRow>
                          <TableHead>Temsilci</TableHead>
                          <TableHead>Panel</TableHead>
                          <TableHead className="text-right">Aksiyon</TableHead>
                        </TableRow>
                      </TableHeader>
                      <TableBody>
                        {salesReps.map(r => (
                          <TableRow key={r.id}>
                            <TableCell>
                              <div className="flex items-center gap-2">
                                <Avatar className="h-8 w-8 shrink-0">
                                  <AvatarFallback className="bg-amber-50 text-amber-700 text-xs">{r.name?.substring(0,2).toUpperCase()}</AvatarFallback>
                                </Avatar>
                                <span className="font-medium">{r.name}</span>
                              </div>
                            </TableCell>
                            <TableCell>
                              <Badge variant="outline" className="bg-slate-100 text-slate-500 border-slate-300">
                                Panel Yok
                              </Badge>
                            </TableCell>
                            <TableCell className="text-right">
                              <Button variant="ghost" size="icon" className="h-8 w-8 text-rose-500 hover:text-rose-600 hover:bg-rose-50" onClick={async () => {
                                if(window.confirm(`${r.name} temsilcisini silmek istediğinize emin misiniz?`)) {
                                  await deleteSalesRep(r.id);
                                  toast.success("Temsilci kaldırıldı.");
                                }
                              }}>
                                <Trash2 className="h-4 w-4" />
                              </Button>
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </div>
                ) : (
                  <div className="p-4 text-center text-sm text-slate-400 border rounded-lg bg-muted/20">
                    Henüz harici temsilci eklenmemiş.
                  </div>
                )}
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="password">
          <div className="grid grid-cols-1 xl:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] gap-6">
            <Card>
              <CardHeader>
                <CardTitle>Şifre Değiştir</CardTitle>
                <CardDescription>
                  Panele girişte kullandığınız şifrenizi buradan güncelleyebilirsiniz. Önce mevcut şifrenizi doğrulamanız gerekir.
                </CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <div className="space-y-2">
                  <Label htmlFor="cur_pwd" className="ml-1 text-slate-600 font-medium">Mevcut Şifre</Label>
                  <Input id="cur_pwd" type="password" value={currentPwd} onChange={(e) => setCurrentPwd(e.target.value)} placeholder="••••••••" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new_pwd" className="ml-1 text-slate-600 font-medium">Yeni Şifre</Label>
                  <Input id="new_pwd" type="password" value={newPwd} onChange={(e) => setNewPwd(e.target.value)} placeholder="En az 6 karakter" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
                <div className="space-y-2">
                  <Label htmlFor="new_pwd_confirm" className="ml-1 text-slate-600 font-medium">Yeni Şifre (Tekrar)</Label>
                  <Input id="new_pwd_confirm" type="password" value={newPwdConfirm} onChange={(e) => setNewPwdConfirm(e.target.value)} placeholder="Tekrar girin" className="rounded-full bg-white shadow-sm border-border/80 px-4" />
                </div>
                <div className="flex justify-end pt-2">
                  <Button className="rounded-full shadow-md" onClick={handleChangePassword} disabled={pwdLoading || !currentPwd || !newPwd || !newPwdConfirm}>
                    {pwdLoading ? "Güncelleniyor..." : "Şifreyi Değiştir"}
                  </Button>
                </div>
              </CardContent>
            </Card>

            <Card>
              <CardHeader>
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <CardTitle>2FA ve Oturum Güvenliği</CardTitle>
                    <CardDescription>
                      Kullanıcı girişleri için ikinci doğrulama, kanal hazırlığı ve oturum süresi politikasını yönetin.
                    </CardDescription>
                  </div>
                  <Badge variant="outline" className="bg-amber-50 text-amber-700 border-amber-200 shrink-0">
                    Bağlantı bekliyor
                  </Badge>
                </div>
              </CardHeader>
              <CardContent className="space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-xs text-slate-500">Politika</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {twoFactorMode === "required" ? "Zorunlu" : twoFactorMode === "pilot" ? "Pilot" : "Kapalı"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-xs text-slate-500">Kanal</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">
                      {twoFactorChannel === "sms" ? "SMS OTP" : twoFactorChannel === "email" ? "E-posta OTP" : "Authenticator"}
                    </p>
                  </div>
                  <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3">
                    <p className="text-xs text-slate-500">Oturum</p>
                    <p className="mt-1 text-sm font-semibold text-slate-900">{twoFactorSessionMinutes} dk</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="space-y-2">
                    <Label htmlFor="two_factor_mode" className="ml-1 text-slate-600 font-medium">2FA Modu</Label>
                    <Select value={twoFactorMode} onValueChange={(value) => value && setTwoFactorMode(value)}>
                      <SelectTrigger id="two_factor_mode" className="rounded-full bg-white shadow-sm border-border/80 px-4">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="off">Kapalı</SelectItem>
                        <SelectItem value="pilot">Pilot kullanıcılar</SelectItem>
                        <SelectItem value="required">Tüm kullanıcılar zorunlu</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2">
                    <Label htmlFor="two_factor_channel" className="ml-1 text-slate-600 font-medium">Doğrulama Kanalı</Label>
                    <Select value={twoFactorChannel} onValueChange={(value) => value && setTwoFactorChannel(value)}>
                      <SelectTrigger id="two_factor_channel" className="rounded-full bg-white shadow-sm border-border/80 px-4">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        <SelectItem value="authenticator">Authenticator uygulaması</SelectItem>
                        <SelectItem value="sms">SMS OTP</SelectItem>
                        <SelectItem value="email">E-posta OTP</SelectItem>
                      </SelectContent>
                    </Select>
                  </div>
                  <div className="space-y-2 md:col-span-2">
                    <Label htmlFor="two_factor_session" className="ml-1 text-slate-600 font-medium">Oturum Süresi (dakika)</Label>
                    <Input
                      id="two_factor_session"
                      type="number"
                      min={15}
                      max={1440}
                      value={twoFactorSessionMinutes}
                      onChange={(e) => setTwoFactorSessionMinutes(e.target.value)}
                      className="rounded-full bg-white shadow-sm border-border/80 px-4"
                    />
                  </div>
                </div>

                <div className="rounded-lg border border-emerald-100 bg-emerald-50/70 p-4 flex gap-3">
                  <ShieldCheck className="h-5 w-5 text-emerald-700 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-sm font-semibold text-emerald-900">Kabul kanıtı</p>
                    <p className="text-sm text-emerald-800">
                      Kayıt `agency_settings/main` dokümanına yazılır ve her değişiklik `audit_logs` altında iz bırakır.
                    </p>
                    <p className="text-xs text-emerald-700">
                      Son güncelleme: {twoFactorUpdatedAt ? new Date(twoFactorUpdatedAt).toLocaleString("tr-TR") : "Henüz yok"}
                    </p>
                  </div>
                </div>

                <div className="flex justify-end">
                  <Button className="rounded-full shadow-md" onClick={handleSaveTwoFactor} disabled={savingTwoFactor}>
                    {savingTwoFactor ? "Kaydediliyor..." : "2FA Hazırlığını Kaydet"}
                  </Button>
                </div>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="types">
          <Card>
            <CardHeader>
              <CardTitle>Özel Poliçe Türleri</CardTitle>
              <CardDescription>
                Hazır branşlara ek olarak kendi poliçe türlerinizi (Örn: Drone Sigortası, Özel Sözleşme) tanımlayın. Poliçe eklerken listede görünecektir.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 max-w-md mb-6">
                <Input
                  placeholder="Yeni Poliçe Türü (Örn: Drone Sigortası)"
                  value={newPolicyType}
                  onChange={(e) => setNewPolicyType(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === "Enter" && newPolicyType.trim()) {
                      await addPolicyType(newPolicyType.trim());
                      setNewPolicyType("");
                      toast.success("Poliçe türü eklendi.");
                    }
                  }}
                />
                <Button onClick={async () => {
                  if (!newPolicyType.trim()) return;
                  await addPolicyType(newPolicyType.trim());
                  setNewPolicyType("");
                  toast.success("Poliçe türü eklendi.");
                }} className="shadow-sm">Ekle</Button>
              </div>
              <div className="border rounded-xl bg-white shadow-sm overflow-hidden">
                <div className="p-4 border-b bg-slate-50/50 text-sm font-medium text-slate-500">Mevcut Özel Türler</div>
                <div className="divide-y max-h-[400px] overflow-y-auto">
                  {policyTypes.length === 0 ? (
                    <div className="p-8 text-center text-slate-400 text-sm">Henüz özel poliçe türü eklenmemiş.</div>
                  ) : (
                    policyTypes.map((t) => (
                      <div key={t.id} className="p-3 px-4 flex items-center justify-between hover:bg-slate-50 transition-colors">
                        <span className="font-semibold text-slate-700">{t.name}</span>
                        <Button variant="ghost" size="icon" onClick={async () => {
                          if (confirm(`${t.name} silinsin mi?`)) {
                            await deletePolicyType(t.id);
                            toast.success("Tür silindi.");
                          }
                        }} className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full">
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="groups">
          <Card>
            <CardHeader>
              <CardTitle>Araç Grupları (Filo)</CardTitle>
              <CardDescription>
                Birden fazla aracı bir ada (Örn: MY Turizm, X Kargo) altında gruplayın. Grup bazlı poliçe yenileme ve raporlama için kullanılır.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="flex gap-2 max-w-md mb-6">
                <Input
                  placeholder="Yeni Grup Adı (Örn: MY Turizm)"
                  value={newGroupName}
                  onChange={(e) => setNewGroupName(e.target.value)}
                  onKeyDown={async (e) => {
                    if (e.key === "Enter" && newGroupName.trim()) {
                      await addVehicleGroup({ name: newGroupName.trim() });
                      setNewGroupName("");
                      toast.success("Grup oluşturuldu.");
                    }
                  }}
                />
                <Button onClick={async () => {
                  if (!newGroupName.trim()) return;
                  await addVehicleGroup({ name: newGroupName.trim() });
                  setNewGroupName("");
                  toast.success("Grup oluşturuldu.");
                }} className="shadow-sm">Oluştur</Button>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="border rounded-xl bg-white shadow-sm overflow-hidden">
                  <div className="p-4 border-b bg-slate-50/50 text-sm font-medium text-slate-500">Gruplar</div>
                  <div className="divide-y max-h-[500px] overflow-y-auto">
                    {vehicleGroups.length === 0 ? (
                      <div className="p-8 text-center text-slate-400 text-sm">Henüz grup oluşturulmamış.</div>
                    ) : (
                      vehicleGroups.map((g) => {
                        const groupVehicles = allVehicles.filter((v) => v.groupId === g.id);
                        const isSelected = selectedGroup?.id === g.id;
                        return (
                          <div key={g.id} className={`p-3 px-4 flex items-center justify-between cursor-pointer transition-colors ${isSelected ? "bg-stone-100 dark:bg-slate-800" : "hover:bg-slate-50 dark:hover:bg-slate-800/50"}`} onClick={() => setSelectedGroup(g)}>
                            <div className="flex items-center gap-2">
                              <Car className="h-4 w-4 text-slate-400" />
                              <div>
                                <div className="font-semibold text-slate-700">{g.name}</div>
                                <div className="text-[11px] text-slate-500">{groupVehicles.length} araç</div>
                              </div>
                            </div>
                            <Button variant="ghost" size="icon" onClick={async (e) => {
                              e.stopPropagation();
                              if (confirm(`${g.name} grubunu silmek istiyor musunuz? Araçlar gruptan çıkarılacak (silinmeyecek).`)) {
                                for (const v of groupVehicles) {
                                  await updateVehicle(v.id, { groupId: "" });
                                }
                                await deleteVehicleGroup(g.id);
                                if (isSelected) setSelectedGroup(null);
                                toast.success("Grup silindi.");
                              }
                            }} className="h-8 w-8 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-full">
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>

                <div className="lg:col-span-2 border rounded-xl bg-white shadow-sm overflow-hidden">
                  <div className="p-4 border-b bg-slate-50/50 text-sm font-medium text-slate-500 flex items-center justify-between">
                    <span>{selectedGroup ? `${selectedGroup.name} — Araçlar` : "Grubu seçin"}</span>
                    {selectedGroup && (
                      <div className="flex gap-2">
                        <Select value={groupVehicleToAdd} onValueChange={(v) => v && setGroupVehicleToAdd(v)}>
                          <SelectTrigger className="h-8 w-[220px] text-xs">
                            <SelectValue placeholder="Araç seçin..." />
                          </SelectTrigger>
                          <SelectContent>
                            {allVehicles.filter((v) => !v.groupId || v.groupId === "").map((v) => {
                              const owner = allCustomers.find((c) => c.id === v.customerId);
                              return <SelectItem key={v.id} value={v.id}>{v.plate} — {v.brand} {v.model} {owner ? `(${owner.name})` : ""}</SelectItem>;
                            })}
                          </SelectContent>
                        </Select>
                        <Button size="sm" className="h-8" disabled={!groupVehicleToAdd} onClick={() => handleAssignVehicleToGroup(selectedGroup.id, groupVehicleToAdd)}>Ekle</Button>
                      </div>
                    )}
                  </div>
                  <div className="max-h-[500px] overflow-y-auto">
                    {!selectedGroup ? (
                      <div className="p-10 text-center text-slate-400 text-sm">Sol listeden bir grup seçin.</div>
                    ) : (
                      <Table>
                        <TableHeader className="bg-transparent">
                          <TableRow className="hover:bg-transparent [&>th]:font-semibold [&>th]:text-slate-600">
                            <TableHead>Plaka</TableHead>
                            <TableHead>Marka/Model</TableHead>
                            <TableHead>Sahip</TableHead>
                            <TableHead className="text-right">İşlem</TableHead>
                          </TableRow>
                        </TableHeader>
                        <TableBody>
                          {allVehicles.filter((v) => v.groupId === selectedGroup.id).map((v) => {
                            const owner = allCustomers.find((c) => c.id === v.customerId);
                            return (
                              <TableRow key={v.id}>
                                <TableCell className="font-mono font-semibold">{v.plate}</TableCell>
                                <TableCell>{v.brand} {v.model}</TableCell>
                                <TableCell className="text-slate-600">{owner?.name || "-"}</TableCell>
                                <TableCell className="text-right">
                                  <Button variant="ghost" size="sm" className="h-7 text-rose-600 hover:bg-rose-50" onClick={() => handleRemoveVehicleFromGroup(v.id)}>Çıkar</Button>
                                </TableCell>
                              </TableRow>
                            );
                          })}
                          {allVehicles.filter((v) => v.groupId === selectedGroup.id).length === 0 && (
                            <TableRow>
                              <TableCell colSpan={4} className="text-center text-slate-400 text-sm py-8">Bu grupta henüz araç yok.</TableCell>
                            </TableRow>
                          )}
                        </TableBody>
                      </Table>
                    )}
                  </div>
                </div>
              </div>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="integrations">
          <div className="space-y-6">
          <SidebarPreferences />
          <Card>
            <CardHeader>
              <CardTitle>API ve Entegrasyonlar</CardTitle>
              <CardDescription>
                Sigorta şirketlerinin web servislerine (API) ve muhasebe programlarına bağlantı sağlayın.
              </CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <MessagingIntegrations />
              <div className="p-4 border rounded-md flex justify-between items-center bg-muted/10">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-stone-100 flex items-center justify-center text-stone-500"><Plug className="w-4 h-4" /></div>
                  <div>
                    <h4 className="font-medium text-sm">Sigorta Şirketi Web Servisleri</h4>
                    <p className="text-xs text-muted-foreground">Yakında</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" disabled>Yakında</Button>
              </div>
              <div className="p-4 border rounded-md flex justify-between items-center bg-muted/10">
                <div className="flex items-center gap-3">
                  <div className="w-9 h-9 rounded-lg bg-stone-100 flex items-center justify-center text-stone-500"><Calculator className="w-4 h-4" /></div>
                  <div>
                    <h4 className="font-medium text-sm">Muhasebe Programı Entegrasyonu</h4>
                    <p className="text-xs text-muted-foreground">Yakında</p>
                  </div>
                </div>
                <Button variant="outline" size="sm" disabled>Yakında</Button>
              </div>
            </CardContent>
          </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
