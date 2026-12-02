"use client";

import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { DateInput } from "@/components/ui/date-input";
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Plus, UploadCloud, FileText, ScanLine, Search } from "lucide-react";
import { toast } from "sonner";
import { listenCustomers, addPolicy, updatePolicy, addTransaction, listenInsuranceCompanies, listenSystemUsers, listenCustomerVehicles, listenSalesReps, addSalesRep, addVehicle, listenPolicyTypes, addCustomerDebt, checkDuplicatePlate, uploadPolicyPdf, updateProposal, addProposalActivity, addPolicyActivity, addCustomer, addCustomerActivity, checkDuplicateCustomer, addOcrDocument, updateOcrDocument, uploadOcrDocument, addOcrExtraction, addOcrReviewQueueItem, listenSubAgencies } from "@/lib/firebase/firestore";
import { CustomerSearchSelect } from "@/components/ui/customer-search-select";
import { parseTRCurrency, parseTrDate } from "@/lib/utils";
import { calcCommission, policyPeriodId, HAKEDIS_RATE } from "@/lib/commission";
import { useAuth } from "@/lib/auth-context";
import { buildInstallmentPlan, getPolicyBranchConfig } from "@/lib/policies";
import { POLICY_BRANCHES, type PolicyOcrResult, parsePolicyOcrHintsFromName } from "@/lib/ocr-policy";

interface AddPolicyDialogProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  defaultCustomer?: any;
  defaultPlaka?: string;
  policyToEdit?: any;
  renewFromPolicy?: any;
  sourceProposal?: any;
  onPolicyCreated?: (policyId: string) => void;
}

const URETIM_TURLERI = ["POLİÇEM", "ŞUBE", "BROKER", "DİĞER"];
const REFERANS_KAYNAKLARI = ["ÇAPRAZ SATIŞ", "ESKİ REFERANS", "GELEN", "KENDİ MÜŞTERİM", "REFERANS", "YENİLEME"];
const NEW_REP_VALUE = "__new_rep__";

function onlyDigits(value: string) {
  return value.replace(/\D/g, "");
}

export function AddPolicyDialog({ open, onOpenChange, defaultCustomer, defaultPlaka, policyToEdit, renewFromPolicy, sourceProposal, onPolicyCreated }: AddPolicyDialogProps = {}) {
  const { user } = useAuth();
  const [internalOpen, setInternalOpen] = useState(false);
  const isControlled = open !== undefined && onOpenChange !== undefined;
  const dialogOpen = isControlled ? open : internalOpen;
  const setDialogOpen = isControlled ? onOpenChange : setInternalOpen;
  
  const [selectedBranch, setSelectedBranch] = useState<string>("");
  const [selectedCompany, setSelectedCompany] = useState<string>(policyToEdit?.company || sourceProposal?.company || "");
  const [customers, setCustomers] = useState<any[]>([]);
  const [companies, setCompanies] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]);
  const [salesReps, setSalesReps] = useState<any[]>([]);
  const [subAgencies, setSubAgencies] = useState<any[]>([]);
  const [selectedTaliAcente, setSelectedTaliAcente] = useState<string>(policyToEdit?.taliAcenteId || "");
  const [taliAcenteCommission, setTaliAcenteCommission] = useState<string>(policyToEdit?.taliAcenteCommissionShare ? String(policyToEdit.taliAcenteCommissionShare) : "");
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>(policyToEdit?.customerId || sourceProposal?.customerId || defaultCustomer?.id || "");
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [selectedRep, setSelectedRep] = useState<string>(policyToEdit?.satisTemsilcisi || "");
  const [newRepName, setNewRepName] = useState("");
  const [showNewRepInput, setShowNewRepInput] = useState(false);
  const [showNewVehicle, setShowNewVehicle] = useState(false);
  const [newPlate, setNewPlate] = useState("");
  const [newBrand, setNewBrand] = useState("");
  const [newModel, setNewModel] = useState("");
  const [selectedPlaka, setSelectedPlaka] = useState(policyToEdit?.plaka || defaultPlaka || "");
  const [motorNo, setMotorNo] = useState<string>(policyToEdit?.motorNo || "");
  const [sasiNo, setSasiNo] = useState<string>(policyToEdit?.sasiNo || "");
  const [documentSerial, setDocumentSerial] = useState<string>(policyToEdit?.documentSerial || "");
  
  const [brutPrim, setBrutPrim] = useState("");
  const [netPrim, setNetPrim] = useState("");
  const [commissionRate, setCommissionRate] = useState("");
  const [issueDate, setIssueDate] = useState("");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [loading, setLoading] = useState(false);
  const [paymentType, setPaymentType] = useState<string>(policyToEdit?.paymentType || "nakit");
  const [paidAmount, setPaidAmount] = useState<string>(policyToEdit?.paidAmount || "");
  const [policyTypes, setPolicyTypes] = useState<any[]>([]);
  const [coverageSummary, setCoverageSummary] = useState("");
  const [coverageLimit, setCoverageLimit] = useState("");
  const [deductible, setDeductible] = useState("");
  const [installmentCount, setInstallmentCount] = useState("1");
  const [policyNo, setPolicyNo] = useState<string>(policyToEdit?.policyNo || "");
  const [sigortaEttiren, setSigortaEttiren] = useState<string>(policyToEdit?.sigortaEttiren || sourceProposal?.customerName || "");
  const [uavt, setUavt] = useState<string>(policyToEdit?.uavt || "");
  const [sigortalilar, setSigortalilar] = useState<string>(policyToEdit?.sigortalilar || "");
  const [policyNote, setPolicyNote] = useState<string>(policyToEdit?.policyNote || sourceProposal?.notes || [sourceProposal?.coverages, sourceProposal?.deductible].filter(Boolean).join(" · ") || "");
  const [customerType, setCustomerType] = useState<"Bireysel" | "Kurumsal">("Bireysel");
  const [identityNo, setIdentityNo] = useState(defaultCustomer?.tcVkn || policyToEdit?.customerTcVkn || "");
  const [newCustomerName, setNewCustomerName] = useState(defaultCustomer?.name && defaultCustomer.name !== "Seçilen Müşteri" ? defaultCustomer.name : "");
  const [newCustomerPhone, setNewCustomerPhone] = useState("");
  const [newCustomerEmail, setNewCustomerEmail] = useState("");
  const [customerLookupStatus, setCustomerLookupStatus] = useState<"idle" | "found" | "new">("idle");
  const [ocrLoading, setOcrLoading] = useState(false);
  const [ocrSummary, setOcrSummary] = useState("");
  const branchConfig = getPolicyBranchConfig(selectedBranch);

  useEffect(() => {
    let unsubVehicles = () => {};
    if (selectedCustomerId) {
       unsubVehicles = listenCustomerVehicles(selectedCustomerId, (data) => setVehicles(data));
    } else {
       setVehicles([]);
    }
    return () => unsubVehicles();
  }, [selectedCustomerId]);

  useEffect(() => {
    if (!selectedPlaka) return;
    const v = vehicles.find((x) => x.plate === selectedPlaka);
    if (v) {
      if (!motorNo && v.engine) setMotorNo(v.engine);
      if (!sasiNo && (v.vin || v.chassis)) setSasiNo(v.vin || v.chassis);
    }
  }, [selectedPlaka, vehicles]);

  useEffect(() => {
    const unsub = listenCustomers((data) => setCustomers(data));
    const unsubCompanies = listenInsuranceCompanies((data) => setCompanies(data));
    const unsubUsers = listenSystemUsers((data) => setUsers(data));
    const unsubReps = listenSalesReps((data) => setSalesReps(data));
    const unsubSubAgencies = listenSubAgencies((data) => setSubAgencies(data));
    const unsubTypes = listenPolicyTypes((data) => setPolicyTypes(data));
    return () => {
      unsub();
      unsubCompanies();
      unsubUsers();
      unsubReps();
      unsubSubAgencies();
      unsubTypes();
    };
  }, []);

  // Form Reset on Open
  useEffect(() => {
    if (dialogOpen) {
      if (policyToEdit) {
        setBrutPrim(policyToEdit.premium?.replace(/[^0-9.]/g, '') || "");
        setNetPrim(policyToEdit.netPremium?.replace(/[^0-9.]/g, '') || "");
        setCommissionRate(policyToEdit.commissionRate || "");
        
        // Tarihleri dd.MM.yyyy formatında tut
        setIssueDate(policyToEdit.issueDate || "");
        setStartDate(policyToEdit.startDate || "");
        setEndDate(policyToEdit.endDate || "");

        // Branch matches the label in getBranchLabel, so reverse finding could be complex, we leave it as string if we cannot find it
        // Or we can just set selectedBranch manually by mapping the known labels back to keys.
        const revMap: Record<string, string> = {
          "Kasko": "kasko", "Trafik": "trafik", "Kısa Süreli Trafik": "kisa_trafik", "İMM": "imm", "DASK": "dask",
          "Konut": "konut", "İşyeri": "isyeri", "Tamamlayıcı Sağlık (TSS)": "tss", "Özel Sağlık (ÖSS)": "oss",
          "Seyahat Sağlık": "seyahat_saglik", "Ferdi Kaza": "ferdi_kaza", "Nakliyat": "nakliyat",
          "Sorumluluk": "sorumluluk", "Hayat": "hayat", "Bireysel Emeklilik (BES)": "bes",
          "Evcil Hayvan": "evcil_hayvan", "Yat Sigortası": "yat"
        };
        setSelectedBranch(revMap[policyToEdit.branch] || policyToEdit.branch || "");
        setSelectedCustomerId(policyToEdit.customerId || defaultCustomer?.id || "");
        setPolicyNo(policyToEdit.policyNo || "");
        setSelectedCompany(policyToEdit.company || "");
        setSigortaEttiren(policyToEdit.sigortaEttiren || "");
        setIdentityNo(policyToEdit.customerTcVkn || "");
        setCustomerLookupStatus(policyToEdit.customerId ? "found" : "idle");
        setSelectedRep(policyToEdit.satisTemsilcisi || "");
        setSelectedTaliAcente(policyToEdit.taliAcenteId || "");
        setTaliAcenteCommission(policyToEdit.taliAcenteCommissionShare ? String(policyToEdit.taliAcenteCommissionShare) : "");
        setSelectedPlaka(policyToEdit.plaka || "");
        setMotorNo(policyToEdit.motorNo || "");
        setDocumentSerial(policyToEdit.documentSerial || "");
        setSasiNo(policyToEdit.sasiNo || "");
        setCoverageSummary(policyToEdit.coverageSummary || "");
        setCoverageLimit(policyToEdit.coverageLimit || "");
        setDeductible(policyToEdit.deductible || "");
        setInstallmentCount(String(policyToEdit.installmentCount || policyToEdit.installmentPlan?.length || 1));
        setUavt(policyToEdit.uavt || "");
        setSigortalilar(policyToEdit.sigortalilar || "");
        setPolicyNote(policyToEdit.policyNote || "");
      } else if (sourceProposal) {
        const now = new Date();
        const oneYear = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
        const toTrDate = (date: Date) => `${String(date.getDate()).padStart(2, "0")}.${String(date.getMonth() + 1).padStart(2, "0")}.${date.getFullYear()}`;
        const branchMap: Record<string, string> = {
          "Kasko": "kasko", "Trafik": "trafik", "DASK": "dask", "Konut": "konut", "İşyeri": "isyeri",
          "Tamamlayıcı Sağlık (TSS)": "tss", "Özel Sağlık (ÖSS)": "oss", "Diğer": "diger",
        };
        setBrutPrim(String(sourceProposal.premium || "").replace(/[^0-9.,]/g, ""));
        setNetPrim(String(sourceProposal.netPremium || sourceProposal.premium || "").replace(/[^0-9.,]/g, ""));
        setCommissionRate(String(sourceProposal.commissionRate || "0"));
        setIssueDate(toTrDate(now));
        setStartDate(toTrDate(now));
        setEndDate(toTrDate(oneYear));
        setSelectedBranch(branchMap[sourceProposal.branch] || String(sourceProposal.branch || "").toLocaleLowerCase("tr-TR"));
        setSelectedCustomerId(sourceProposal.customerId || defaultCustomer?.id || "");
        setPolicyNo("");
        setSelectedCompany(sourceProposal.company || "");
        setSigortaEttiren(sourceProposal.customerName || defaultCustomer?.name || "");
        setIdentityNo(defaultCustomer?.tcVkn || "");
        setCustomerLookupStatus(sourceProposal.customerId || defaultCustomer?.id ? "found" : "idle");
        setSelectedRep(sourceProposal.assignedTo || "");
        setSelectedTaliAcente("");
        setTaliAcenteCommission("");
        setSelectedPlaka(sourceProposal.plaka || defaultPlaka || "");
        setMotorNo(sourceProposal.motorNo || "");
        setSasiNo(sourceProposal.sasiNo || "");
        setPaymentType("borc");
        setPaidAmount("");
        setCoverageSummary(sourceProposal.coverages || "");
        setCoverageLimit(sourceProposal.coverageLimit || "");
        setDeductible(sourceProposal.deductible || "");
        setInstallmentCount(String(sourceProposal.installments || 1));
        setUavt(sourceProposal.uavt || "");
        setSigortalilar(sourceProposal.customerName || "");
        setPolicyNote(sourceProposal.notes || [sourceProposal.coverages, sourceProposal.deductible].filter(Boolean).join(" · ") || "");
      } else if (renewFromPolicy) {
        // Pre-fill from old policy for renewal
        setBrutPrim("");
        setNetPrim("");
        setCommissionRate(renewFromPolicy.commissionRate || "");
        const now = new Date();
        const todayStr = `${String(now.getDate()).padStart(2,'0')}.${String(now.getMonth()+1).padStart(2,'0')}.${now.getFullYear()}`;
        setIssueDate(todayStr);
        // Start date = old policy end date (yeni poliçe eski bitiş tarihinden başlar)
        setStartDate(renewFromPolicy.endDate || todayStr);
        // Auto calc end date +1 year from start
        if (renewFromPolicy.endDate) {
          const parts = renewFromPolicy.endDate.split(".");
          if (parts.length === 3) {
            const d = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
            d.setFullYear(d.getFullYear() + 1);
            setEndDate(`${String(d.getDate()).padStart(2,'0')}.${String(d.getMonth()+1).padStart(2,'0')}.${d.getFullYear()}`);
          }
        } else {
          setEndDate("");
        }
        const revMap: Record<string, string> = {
          "Kasko": "kasko", "Trafik": "trafik", "Kısa Süreli Trafik": "kisa_trafik", "İMM": "imm", "DASK": "dask",
          "Konut": "konut", "İşyeri": "isyeri", "Tamamlayıcı Sağlık (TSS)": "tss", "Özel Sağlık (ÖSS)": "oss",
          "Seyahat Sağlık": "seyahat_saglik", "Ferdi Kaza": "ferdi_kaza", "Nakliyat": "nakliyat",
          "Sorumluluk": "sorumluluk", "Hayat": "hayat", "Bireysel Emeklilik (BES)": "bes",
          "Evcil Hayvan": "evcil_hayvan", "Yat Sigortası": "yat"
        };
        setSelectedBranch(revMap[renewFromPolicy.branch] || renewFromPolicy.branch || "");
        // Yenileme kayıtlarının customerId'si sentetik olabilir ("real-<tc>"); gerçek müşteri değildir.
        // Gerçek Firestore id varsa onu kullan, yoksa resolver effect TC/isimle eşleştirsin.
        const renewRawId = String(renewFromPolicy.customerId || "");
        const renewHasRealId = Boolean(renewRawId) && !renewRawId.startsWith("real-");
        setSelectedCustomerId(renewHasRealId ? renewRawId : defaultCustomer?.id || "");
        setPolicyNo("");
        setSelectedCompany(renewFromPolicy.company || "");
        setSigortaEttiren(renewFromPolicy.customer || defaultCustomer?.name || "");
        setNewCustomerName(renewFromPolicy.customer || defaultCustomer?.name || "");
        setIdentityNo(onlyDigits(String(renewFromPolicy.customerTcVkn || "")) || defaultCustomer?.tcVkn || "");
        setCustomerLookupStatus(renewHasRealId || defaultCustomer?.id ? "found" : renewFromPolicy.customer ? "new" : "idle");
        setSelectedRep(renewFromPolicy.satisTemsilcisi || "");
        setSelectedTaliAcente(renewFromPolicy.taliAcenteId || "");
        setTaliAcenteCommission(renewFromPolicy.taliAcenteCommissionShare ? String(renewFromPolicy.taliAcenteCommissionShare) : "");
        setSelectedPlaka(renewFromPolicy.plaka || defaultPlaka || "");
        setMotorNo(renewFromPolicy.motorNo || "");
        setDocumentSerial(renewFromPolicy.documentSerial || "");
        setSasiNo(renewFromPolicy.sasiNo || "");
        setShowNewRepInput(false);
        setNewRepName("");
        setShowNewVehicle(false);
        setNewPlate("");
        setNewBrand("");
        setNewModel("");
        setCoverageSummary(renewFromPolicy.coverageSummary || "");
        setCoverageLimit(renewFromPolicy.coverageLimit || "");
        setDeductible(renewFromPolicy.deductible || "");
        setInstallmentCount(String(renewFromPolicy.installmentCount || renewFromPolicy.installmentPlan?.length || 1));
        setUavt(renewFromPolicy.uavt || "");
        setSigortalilar(renewFromPolicy.sigortalilar || renewFromPolicy.customer || "");
        setPolicyNote(renewFromPolicy.policyNote || "");
      } else {
        setBrutPrim("");
        setNetPrim("");
        setCommissionRate("");
        const now = new Date();
        const todayStr = `${String(now.getDate()).padStart(2,'0')}.${String(now.getMonth()+1).padStart(2,'0')}.${now.getFullYear()}`;
        const oneYear = new Date(now.getFullYear() + 1, now.getMonth(), now.getDate());
        const oneYearStr = `${String(oneYear.getDate()).padStart(2,'0')}.${String(oneYear.getMonth()+1).padStart(2,'0')}.${oneYear.getFullYear()}`;
        setIssueDate(todayStr);
        setStartDate(todayStr);
        setEndDate(oneYearStr);
        setSelectedBranch("");
        setSelectedCustomerId(defaultCustomer?.id || "");
        setPolicyNo("");
        setSelectedCompany("");
        setSigortaEttiren(defaultCustomer?.name && defaultCustomer.name !== "Seçilen Müşteri" ? defaultCustomer.name : "");
        setIdentityNo(defaultCustomer?.tcVkn || "");
        setNewCustomerName(defaultCustomer?.name && defaultCustomer.name !== "Seçilen Müşteri" ? defaultCustomer.name : "");
        setNewCustomerPhone("");
        setNewCustomerEmail("");
        setCustomerType("Bireysel");
        setCustomerLookupStatus(defaultCustomer?.id ? "found" : "idle");
        setSelectedRep("");
        setSelectedTaliAcente("");
        setTaliAcenteCommission("");
        setShowNewRepInput(false);
        setNewRepName("");
        setSelectedPlaka(defaultPlaka || "");
        setMotorNo("");
        setSasiNo("");
        setDocumentSerial("");
        setShowNewVehicle(false);
        setNewPlate("");
        setNewBrand("");
        setNewModel("");
        setPaymentType("nakit");
        setPaidAmount("");
        setCoverageSummary("");
        setCoverageLimit("");
        setDeductible("");
        setInstallmentCount("1");
        setUavt("");
        setSigortalilar("");
        setPolicyNote("");
        setOcrSummary("");
      }
    }
  }, [dialogOpen, policyToEdit, defaultCustomer, defaultPlaka, renewFromPolicy, sourceProposal]);

  const selectedCustomer = customers.find((c) => c.id === selectedCustomerId);

  // Yenileme: sentetik id ile gelen kayıt için gerçek müşteriyi TC veya isimle eşleştir
  // (müşteri listesi geç yüklenirse de yakalar).
  useEffect(() => {
    if (!dialogOpen || !renewFromPolicy || selectedCustomerId || customers.length === 0) return;
    const renewTc = onlyDigits(String(renewFromPolicy.customerTcVkn || ""));
    const renewName = String(renewFromPolicy.customer || "").trim().toLocaleLowerCase("tr-TR");
    const match =
      (renewTc && customers.find((c) => String(c.tcVkn || "") === renewTc)) ||
      (renewName && customers.find((c) => String(c.name || "").trim().toLocaleLowerCase("tr-TR") === renewName));
    if (match) {
      setSelectedCustomerId(match.id);
      setCustomerLookupStatus("found");
    }
  }, [dialogOpen, renewFromPolicy, customers, selectedCustomerId]);

  useEffect(() => {
    if (!selectedCustomer) return;
    setIdentityNo(selectedCustomer.tcVkn || "");
    setNewCustomerName(selectedCustomer.name || "");
    setNewCustomerPhone(selectedCustomer.phone && selectedCustomer.phone !== "Belirtilmemiş" ? selectedCustomer.phone : "");
    setNewCustomerEmail(selectedCustomer.email && selectedCustomer.email !== "Belirtilmemiş" ? selectedCustomer.email : "");
    setCustomerType(selectedCustomer.type === "Kurumsal" ? "Kurumsal" : "Bireysel");
    setSigortaEttiren((current) => current || selectedCustomer.name || "");
    setSigortalilar((current) => current || selectedCustomer.name || "");
    setCustomerLookupStatus("found");
  }, [selectedCustomer]);

  const handleIdentityLookup = async () => {
    const normalized = onlyDigits(identityNo);
    if (normalized.length < 10) {
      toast.error("TC/VKN için en az 10 hane girin.");
      return;
    }
    setIdentityNo(normalized);
    const localMatch = customers.find((item) => String(item.tcVkn || "") === normalized);
    const found = localMatch || (await checkDuplicateCustomer(normalized));
    if (found) {
      setSelectedCustomerId(found.id);
      setNewCustomerName(found.name || "");
      setNewCustomerPhone(found.phone && found.phone !== "Belirtilmemiş" ? found.phone : "");
      setNewCustomerEmail(found.email && found.email !== "Belirtilmemiş" ? found.email : "");
      setCustomerType(found.type === "Kurumsal" ? "Kurumsal" : "Bireysel");
      setSigortaEttiren(found.name || "");
      setSigortalilar((current) => current || found.name || "");
      setCustomerLookupStatus("found");
      toast.success("Müşteri kaydı bulundu", { description: found.name });
      return;
    }
    setSelectedCustomerId("");
    setCustomerLookupStatus("new");
    toast.info("Kayıt bulunamadı", { description: "Müşteri bilgilerini bu ekranda tamamlayıp poliçeye devam edebilirsiniz." });
  };

  const resolveCompanyName = (value?: string) => {
    if (!value) return "";
    const normalized = value.toLocaleLowerCase("tr-TR");
    return companies.find((item) => String(item.name || "").toLocaleLowerCase("tr-TR").includes(normalized) || normalized.includes(String(item.name || "").toLocaleLowerCase("tr-TR")))?.name || value;
  };

  const applyOcrFieldsToForm = (ocrResult: PolicyOcrResult) => {
    const fields = ocrResult.fields;
    if (fields.identityNo) setIdentityNo(fields.identityNo);
    if (fields.policyNo) setPolicyNo(fields.policyNo);
    if (fields.insured) {
      setNewCustomerName((current: string) => current || fields.insured || "");
      setSigortalilar((current: string) => current || fields.insured || "");
      setSigortaEttiren((current: string) => current || fields.sigortaEttiren || fields.insured || "");
    }
    if (fields.sigortaEttiren) setSigortaEttiren(fields.sigortaEttiren);
    if (fields.plate) {
      setSelectedPlaka(fields.plate);
      setNewPlate(fields.plate);
    }
    if (fields.premium) setBrutPrim((current: string) => current || fields.premium || "");
    if (fields.netPremium || fields.premium) setNetPrim((current: string) => current || fields.netPremium || fields.premium || "");
    if (fields.branch) setSelectedBranch(fields.branch);
    if (fields.company) setSelectedCompany(resolveCompanyName(fields.company));
    if (fields.issueDate) setIssueDate(fields.issueDate);
    if (fields.startDate) setStartDate(fields.startDate);
    if (fields.endDate) setEndDate(fields.endDate);
    if (fields.uavt) setUavt(fields.uavt);
    if (fields.motorNo) setMotorNo(fields.motorNo);
    if (fields.sasiNo) setSasiNo(fields.sasiNo);
    if (fields.coverageSummary) setCoverageSummary((current: string) => current || fields.coverageSummary || "");
    if (fields.paymentType) setPaymentType(fields.paymentType.toLocaleLowerCase("tr-TR").includes("taksit") ? "taksit" : fields.paymentType.toLocaleLowerCase("tr-TR").includes("bor") ? "borc" : "nakit");
    if (fields.installmentCount) setInstallmentCount(String(Math.max(1, Math.min(24, Number(fields.installmentCount) || 1))));
  };

  const handleOcrFileSelected = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setOcrLoading(true);
    try {
      const uploadForm = new FormData();
      uploadForm.append("file", file);
      const apiResponse = await fetch("/api/ocr/policy", {
        method: "POST",
        body: uploadForm,
      });
      const apiPayload = await apiResponse.json().catch(() => ({}));
      const ocrResult: PolicyOcrResult = apiPayload?.ok && apiPayload.result ? apiPayload.result : apiPayload?.fallback || parsePolicyOcrHintsFromName(file.name);
      applyOcrFieldsToForm(ocrResult);
      const fields = ocrResult.fields;
      const appliedFields = [
        fields.policyNo && `Poliçe no: ${fields.policyNo}`,
        fields.identityNo && `TC/VKN: ${fields.identityNo}`,
        fields.insured && `Sigortalı: ${fields.insured}`,
        fields.plate && `Plaka: ${fields.plate}`,
        fields.premium && `Prim: ${fields.premium}`,
        fields.startDate && `Başlangıç: ${fields.startDate}`,
      ].filter(Boolean);

      const ref = await addOcrDocument({
        fileName: file.name,
        customerName: selectedCustomer?.name || fields.insured || newCustomerName || "Poliçe ekleme ekranı",
        customerId: selectedCustomerId || "",
        policyNo: fields.policyNo || "",
        branch: fields.branch ? getBranchLabel(fields.branch) : selectedBranch ? getBranchLabel(selectedBranch) : "Poliçe",
        company: fields.company || selectedCompany || "",
        plate: fields.plate || "",
        premium: fields.premium || "",
        startDate: fields.startDate || "",
        endDate: fields.endDate || "",
        score: ocrResult.confidence,
        status: ocrResult.confidence >= 80 ? "Forma işlendi" : "Alan düzeltme",
        ownerName: user?.name || "Operasyon",
        uploadedBy: user?.name || "Sistem",
        fileSize: file.size,
        fileType: file.type || "application/octet-stream",
        source: ocrResult.source === "openai" ? "add_policy_dialog_openai" : ocrResult.source === "pdf_text" ? "add_policy_dialog_pdf_text" : "add_policy_dialog_fallback",
        warnings: ocrResult.warnings,
        rawText: ocrResult.rawText || "",
      });
      const documentUrl = await uploadOcrDocument(ref.id, file);
      await updateOcrDocument(ref.id, { documentUrl });
      await Promise.all(
        [
          ["policyNo", "Poliçe No", fields.policyNo],
          ["insured", "Sigortalı", fields.insured],
          ["identityNo", "TC/VKN", fields.identityNo],
          ["branch", "Branş", fields.branch ? getBranchLabel(fields.branch) : ""],
          ["company", "Şirket", fields.company],
          ["plate", "Plaka", fields.plate],
          ["premium", "Prim", fields.premium],
          ["netPremium", "Net Prim", fields.netPremium],
          ["issueDate", "Tanzim", fields.issueDate],
          ["startDate", "Başlangıç", fields.startDate],
          ["endDate", "Bitiş", fields.endDate],
          ["uavt", "UAVT", fields.uavt],
          ["motorNo", "Motor No", fields.motorNo],
          ["sasiNo", "Şasi No", fields.sasiNo],
          ["fileName", "Dosya", file.name],
        ]
          .filter(([, , value]) => value)
          .map(([fieldKey, label, value]) =>
            addOcrExtraction({
              documentId: ref.id,
              fieldKey,
              label,
              value,
              score: fieldKey === "fileName" ? 100 : ocrResult.confidence,
            }),
          ),
      );
      await addOcrReviewQueueItem({
        documentId: ref.id,
        fileName: file.name,
        customerName: selectedCustomer?.name || fields.insured || newCustomerName || "Poliçe ekleme ekranı",
        policyNo: fields.policyNo || "",
        action: ocrResult.confidence >= 80 ? "Poliçe formu alan kontrolü" : "Alan düzeltme",
        status: ocrResult.confidence >= 80 ? "Forma işlendi" : "Bekliyor",
        ownerName: user?.name || "Operasyon",
      });
      setOcrSummary(
        appliedFields.join(" · ") ||
          (ocrResult.source === "openai"
            ? "Belge okundu ancak net alan bulunamadı; eksik bilgileri aşağıdan elle tamamlayın."
            : "OpenAI OCR aktif değil; dosya adından bulunan sınırlı bilgiler işlendi."),
      );
      if (fields.identityNo) {
        const found = customers.find((item) => String(item.tcVkn || "") === fields.identityNo) || (await checkDuplicateCustomer(fields.identityNo));
        if (found) {
          setSelectedCustomerId(found.id);
          setNewCustomerName(found.name || "");
          setCustomerLookupStatus("found");
        } else {
          setSelectedCustomerId("");
          setCustomerLookupStatus("new");
        }
      }
      if (apiPayload?.ok) {
        toast.success(ocrResult.source === "pdf_text" ? "PDF metni forma işlendi" : "OCR alanları forma işlendi", { description: "Eksik veya hatalı kalan bilgileri yeni poliçe ekranında düzeltebilirsiniz." });
      } else {
        toast.warning("OCR yedek modda çalıştı", { description: apiPayload?.message || "Alanlar dosya adından sınırlı tahmin edildi." });
      }
    } catch (error: any) {
      toast.error("OCR ön tarama kaydedilemedi", { description: error.message });
    } finally {
      setOcrLoading(false);
    }
  };

  // Auto-calculate end date (dd.MM.yyyy)
  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (val) {
      const parts = val.split(".");
      if (parts.length === 3) {
        const dateObj = new Date(parseInt(parts[2]), parseInt(parts[1]) - 1, parseInt(parts[0]));
        if (!isNaN(dateObj.getTime())) {
          dateObj.setFullYear(dateObj.getFullYear() + 1);
          setEndDate(`${String(dateObj.getDate()).padStart(2,'0')}.${String(dateObj.getMonth()+1).padStart(2,'0')}.${dateObj.getFullYear()}`);
        }
      }
    }
  };

  const getBranchLabel = (val: string) => {
    const map: Record<string, string> = {
      kasko: "Kasko", trafik: "Trafik", kisa_trafik: "Kısa Süreli Trafik", imm: "İMM", dask: "DASK",
      konut: "Konut", isyeri: "İşyeri", tss: "Tamamlayıcı Sağlık (TSS)", oss: "Özel Sağlık (ÖSS)",
      seyahat_saglik: "Seyahat Sağlık", ferdi_kaza: "Ferdi Kaza", nakliyat: "Nakliyat",
      sorumluluk: "Sorumluluk", hayat: "Hayat", bes: "Bireysel Emeklilik (BES)",
      evcil_hayvan: "Evcil Hayvan", yat: "Yat Sigortası",
    };
    return map[val] || val;
  };

  const calculateCommissionValue = () => {
    const n = parseTRCurrency(netPrim);
    const c = parseTRCurrency(commissionRate);
    if (!isNaN(n) && !isNaN(c)) {
      return (n * (c / 100)).toFixed(2);
    }
    return "0.00";
  };

  const breakdown = calcCommission(netPrim || 0, commissionRate || 0);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    let customerId = selectedCustomerId || formData.get("customer")?.toString();
    let customerObj = customers.find(c => c.id === customerId);
    const inlineCustomerName = newCustomerName.trim();
    const resolvedName = customerObj?.name || inlineCustomerName || (defaultCustomer?.name !== "Seçilen Müşteri" ? defaultCustomer?.name : null) || "Bilinmeyen Müşteri";

    const requiredErrors: string[] = [];
    if (!customerId && !inlineCustomerName) requiredErrors.push("müşteri");
    if (!selectedBranch) requiredErrors.push("poliçe türü");
    if (branchConfig.required.includes("plate") && !selectedPlaka) requiredErrors.push("plaka");
    if (branchConfig.required.includes("chassis") && !sasiNo.trim()) requiredErrors.push("şasi no");
    if (branchConfig.required.includes("uavt") && !uavt.trim()) requiredErrors.push("UAVT kodu");
    if (branchConfig.required.includes("network") && !String(formData.get("network") || "").trim()) requiredErrors.push("sağlık networkü");
    if (branchConfig.required.includes("insuredPeople") && !sigortalilar.trim()) requiredErrors.push("sigortalılar");
    if (branchConfig.required.includes("besPayment") && !String(formData.get("bes_aylik_odeme") || "").trim()) requiredErrors.push("BES periyodik ödeme tutarı");
    if (requiredErrors.length > 0) {
      toast.error("Branş için zorunlu alanlar eksik", { description: requiredErrors.join(", ") });
      return;
    }
    setLoading(true);

    const pdfFile = formData.get("policy_pdf") as File | null;
    const hasPdf = pdfFile && pdfFile.size > 0;
    
    const comm = calcCommission(netPrim || 0, commissionRate || 0);
    const periodId = policyPeriodId({ issueDate });
    const brutVal = parseTRCurrency(brutPrim || "0");
    const paidVal = parseTRCurrency(paidAmount || "0");
    const debtVal = paymentType === "borc" ? Math.max(brutVal - paidVal, 0) : 0;
    const safeInstallmentCount = Math.max(1, Math.min(24, Number(installmentCount) || 1));
    const installmentPlan = buildInstallmentPlan(brutVal, safeInstallmentCount, startDate || issueDate);
    const parsedEndDate = parseTrDate(endDate);
    const daysLeft = parsedEndDate
      ? Math.ceil((parsedEndDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
      : undefined;

    const data: any = {
      customerId: customerObj?.id || defaultCustomer?.id || "",
      customer: resolvedName,
      customerTcVkn: customerObj?.tcVkn || onlyDigits(identityNo),
      branch: getBranchLabel(selectedBranch),
      company: formData.get("company_name") || "Belirtilmemiş Sigorta",
      policyNo: policyNo || "POL-" + Math.floor(Math.random() * 100000),
      issueDate: issueDate,
      startDate: startDate,
      endDate: endDate,
      daysLeft,
      premium: (brutPrim || "0") + " ₺",
      netPremium: (netPrim || "0") + " ₺",
      commissionRate: commissionRate || "0",
      commissionValue: comm.netKomisyon.toFixed(2) + " ₺",
      hakedis: comm.hakedis,
      ofisPayi: comm.ofisPayi,
      periodId: periodId || "",
      paymentType,
      paidAmount: paidVal,
      remainingDebt: debtVal,
      installmentCount: safeInstallmentCount,
      installmentPlan,
      coverageSummary: coverageSummary.trim(),
      coverageLimit: coverageLimit.trim(),
      deductible: deductible.trim(),
      branchGroup: branchConfig.group,
      uretimTuru: formData.get("uretim_turu") || "",
      sigortaEttiren: sigortaEttiren || resolvedName,
      referansKaynagi: formData.get("referans_kaynagi") || "",
      satisTemsilcisi: selectedRep || "",
      taliAcenteId: selectedTaliAcente || "",
      taliAcenteName: subAgencies.find((a) => a.id === selectedTaliAcente)?.name || "",
      taliAcenteCommissionShare: taliAcenteCommission.trim() ? Number(taliAcenteCommission.replace(",", ".")) || 0 : "",
      network: formData.get("network") || "",
      sigortalilar: sigortalilar || "",
      plaka: selectedPlaka || "",
      motorNo: motorNo || "",
      sasiNo: sasiNo || "",
      documentSerial: documentSerial || "",
      uavt,
      policyNote,
      besBaslangicTutari: formData.get("bes_baslangic_tutari") || "",
      besAylikOdeme: formData.get("bes_aylik_odeme") || "",
      isZeyil: formData.get("is_zeyil") === "on",
      isLifelongCommission: formData.get("is_lifelong_commission") === "on",
      renewalStatus: "Aktif",
      renewalFromPolicyId: renewFromPolicy?.id || "",
      sourceProposalId: sourceProposal?.id || "",
      sourceProposalGroupId: sourceProposal?.comparisonGroupId || "",
      proposalSnapshot: sourceProposal ? {
        company: sourceProposal.company || "",
        premium: sourceProposal.premium || 0,
        coverages: sourceProposal.coverages || "",
        deductible: sourceProposal.deductible || "",
        installments: sourceProposal.installments || 1,
        validUntil: sourceProposal.validUntil || "",
      } : null,
    };

    try {
      if (!customerId) {
        const normalized = onlyDigits(identityNo);
        if (normalized && normalized.length < 10) {
          toast.error("TC/VKN eksik", { description: "Müşteri oluşturmak için TC/VKN 10 veya 11 hane olmalı." });
          return;
        }
        const duplicate = normalized ? await checkDuplicateCustomer(normalized) : null;
        if (duplicate) {
          customerId = duplicate.id;
          customerObj = duplicate;
          setSelectedCustomerId(duplicate.id);
        } else {
          const customerRef = await addCustomer({
            name: inlineCustomerName,
            type: customerType,
            tcVkn: normalized,
            phone: newCustomerPhone.trim() || "Belirtilmemiş",
            email: newCustomerEmail.trim() || "Belirtilmemiş",
            segment: "B",
            status: "Aktif",
            policyCount: 0,
            calismaTipi: "pesin",
            leadStatus: "Müşteri",
            riskScore: 35,
          });
          customerId = customerRef.id;
          customerObj = {
            id: customerRef.id,
            name: inlineCustomerName,
            type: customerType,
            tcVkn: normalized,
            phone: newCustomerPhone.trim() || "Belirtilmemiş",
            email: newCustomerEmail.trim() || "Belirtilmemiş",
          };
          setSelectedCustomerId(customerRef.id);
          await addCustomerActivity({
            customerId: customerRef.id,
            customerName: inlineCustomerName,
            title: "Poliçe ekranından müşteri oluşturuldu",
            description: `${customerType} müşteri kaydı poliçe ekleme sırasında açıldı.`,
            actorId: user?.uid || user?.id || "demo",
            actorName: user?.name || "Acente personeli",
          });
        }
        data.customerId = customerObj?.id || customerId || "";
        data.customer = customerObj?.name || inlineCustomerName;
        data.customerTcVkn = customerObj?.tcVkn || normalized;
        data.sigortaEttiren = sigortaEttiren || data.customer;
      }
      if (policyToEdit) {
         if (hasPdf) {
           try {
             const url = await uploadPolicyPdf(policyToEdit.id, pdfFile as File);
             data.pdfURL = url;
           } catch (uploadErr: any) {
             toast.warning("PDF yüklenemedi", { description: uploadErr.message });
           }
         }
         await updatePolicy(policyToEdit.id, data);
         await addPolicyActivity({
           policyId: policyToEdit.id,
           type: "updated",
           title: "Poliçe bilgileri güncellendi",
           description: `${data.branch} poliçesinin teminat, vade veya finans bilgileri güncellendi.`,
           actorId: user?.id || user?.uid || "demo",
           actorName: user?.name || "Sistem kullanıcısı",
         });
         toast.success("Poliçe Başarıyla Güncellendi!");
      } else {
         const newPolicyRef = await addPolicy(data);
         await addPolicyActivity({
           policyId: newPolicyRef.id,
           type: renewFromPolicy?.id ? "renewal_created" : sourceProposal?.id ? "proposal_converted" : "created",
           title: renewFromPolicy?.id ? "Yenileme poliçesi oluşturuldu" : sourceProposal?.id ? "Tekliften poliçe oluşturuldu" : "Poliçe oluşturuldu",
           description: `${data.company} · ${data.branch} · ${data.policyNo}`,
           actorId: user?.id || user?.uid || "demo",
           actorName: user?.name || "Sistem kullanıcısı",
         });
         if (hasPdf) {
           try {
             const url = await uploadPolicyPdf(newPolicyRef.id, pdfFile as File);
             await updatePolicy(newPolicyRef.id, { pdfURL: url });
           } catch (uploadErr: any) {
             toast.warning("PDF yüklenemedi", { description: `${uploadErr.message}. Poliçe kaydedildi, düzenle ekranından PDF'i tekrar yükleyebilirsiniz.` });
           }
         }
         // Hakediş (%70) kasaya yaz — ofis payı ayrı tutulur
         if (comm.hakedis > 0) {
           await addTransaction({
             type: "gelir",
             amount: comm.hakedis,
             description: `${data.customer} - ${data.branch} hakediş (%70 - No: ${data.policyNo})`,
             category: "hakedis",
             date: data.issueDate || new Date().toLocaleDateString("tr-TR"),
             periodId: periodId || "",
             policyId: newPolicyRef.id,
             netKomisyon: comm.netKomisyon,
             ofisPayi: comm.ofisPayi,
           });
         }
         // Nakit/Kart tahsilat → kasa girişi (brüt prim)
         if ((paymentType === "nakit" || paymentType === "kart" || paymentType === "ofis_karti") && brutVal > 0) {
           const methodLabel = paymentType === "nakit" ? "Nakit" : paymentType === "kart" ? "Müşteri Kartı" : "Ofis Kartı";
           await addTransaction({
             type: "tahsilat",
             amount: brutVal,
             description: `${data.customer} - ${data.branch} prim tahsilatı (${methodLabel})`,
             category: "prim_tahsilat",
             paymentMethod: paymentType,
             date: data.issueDate || new Date().toLocaleDateString("tr-TR"),
             periodId: periodId || "",
             policyId: newPolicyRef.id,
           });
         }
         // Borç → customer_debts kaydı aç
         if (paymentType === "borc" && debtVal > 0) {
           await addCustomerDebt({
             customerId: data.customerId,
             customerName: data.customer,
             policyId: newPolicyRef.id,
             policyNo: data.policyNo,
             branch: data.branch,
             totalAmount: brutVal,
             paidAmount: paidVal,
             remainingAmount: debtVal,
             periodId: periodId || "",
             issueDate: data.issueDate,
             status: "acik",
           });
           // Kısmi ödeme varsa onu da kasaya yaz
           if (paidVal > 0) {
             await addTransaction({
               type: "tahsilat",
               amount: paidVal,
               description: `${data.customer} - ${data.branch} kısmi tahsilat (No: ${data.policyNo})`,
               category: "prim_tahsilat",
               paymentMethod: "kismi",
               date: data.issueDate || new Date().toLocaleDateString("tr-TR"),
               periodId: periodId || "",
               policyId: newPolicyRef.id,
             });
           }
         }
         // If this is a renewal, mark old policy as "Yenilendi"
         if (renewFromPolicy?.id) {
           await updatePolicy(renewFromPolicy.id, {
             renewalStatus: "Yenilendi",
             renewedByPolicyId: newPolicyRef.id,
           });
           await addPolicyActivity({
             policyId: renewFromPolicy.id,
             type: "renewed",
             title: "Poliçe yenilendi",
             description: `Yeni poliçe: ${data.policyNo}`,
             actorId: user?.id || user?.uid || "demo",
             actorName: user?.name || "Sistem kullanıcısı",
           });
           toast.success("Yenileme Poliçesi Kaydedildi!", { description: `Eski poliçe (${renewFromPolicy.policyNo}) "Yenilendi" olarak işaretlendi.` });
         } else if (sourceProposal?.id) {
           await updateProposal(sourceProposal.id, {
             status: "Poliçeleşti",
             convertedPolicyId: newPolicyRef.id,
             convertedAt: new Date().toISOString(),
           });
           await addProposalActivity({
             proposalId: sourceProposal.id,
             comparisonGroupId: sourceProposal.comparisonGroupId || "",
             type: "converted",
             title: "Teklif poliçeye dönüştürüldü",
             description: `Oluşturulan poliçe: ${data.policyNo}`,
             actorId: user?.id || user?.uid || "demo",
             actorName: user?.name || "Sistem kullanıcısı",
           });
           onPolicyCreated?.(newPolicyRef.id);
           toast.success("Teklif poliçeye dönüştürüldü", { description: `Poliçe no: ${data.policyNo}` });
         } else {
           toast.success("Yeni Poliçe Başarıyla Kaydedildi!");
         }
      }
      setDialogOpen(false);
    } catch (error: any) {
      toast.error("Hata", { description: error.message });
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
      {!isControlled && (
        <DialogTrigger render={<Button className="rounded-full shadow-md hover:shadow-lg transition-all" />}>
          <Plus className="h-4 w-4 mr-2" />
          Yeni Poliçe
        </DialogTrigger>
      )}
      <DialogContent className="sm:max-w-[700px] max-h-[90vh] overflow-y-auto">
        <DialogHeader className="border-b pb-4 mb-4">
          <DialogTitle className="text-xl">{policyToEdit ? "Poliçeyi Düzenle" : renewFromPolicy ? `Yenileme Poliçesi — ${renewFromPolicy.policyNo}` : sourceProposal ? `${sourceProposal.company} Teklifini Poliçeleştir` : "Yeni Poliçe"}</DialogTitle>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-4 rounded-lg border border-stone-200 bg-stone-50 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-stone-900">Müşteri hızlı kayıt</p>
                <p className="text-xs text-stone-600">TC/VKN girildiğinde kayıt aranır; yoksa bilgileri burada tamamlayıp poliçeye devam edilir.</p>
              </div>
              <div className="rounded-full border border-stone-200 bg-white px-2 py-1 text-[11px] font-semibold text-stone-700">
                {customerLookupStatus === "found" ? "Kayıt bulundu" : customerLookupStatus === "new" ? "Yeni kayıt" : "Hazır"}
              </div>
            </div>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-[130px_1fr_auto]">
              <Select value={customerType} onValueChange={(value) => value && setCustomerType(value as "Bireysel" | "Kurumsal")}>
                <SelectTrigger className="bg-white">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Bireysel">Bireysel</SelectItem>
                  <SelectItem value="Kurumsal">Kurumsal</SelectItem>
                </SelectContent>
              </Select>
              <Input
                value={identityNo}
                onChange={(event) => setIdentityNo(onlyDigits(event.target.value).slice(0, customerType === "Kurumsal" ? 10 : 11))}
                onBlur={() => {
                  if (onlyDigits(identityNo).length >= 10) void handleIdentityLookup();
                }}
                placeholder={customerType === "Kurumsal" ? "10 haneli VKN" : "11 haneli TC"}
                className="bg-white"
              />
              <Button type="button" variant="outline" onClick={handleIdentityLookup} className="gap-2 bg-white">
                <Search className="h-4 w-4" />
                Ara
              </Button>
            </div>
            {(!selectedCustomerId || customerLookupStatus === "new") && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="inline_customer_name">{customerType === "Kurumsal" ? "Firma Ünvanı" : "Ad Soyad"}</Label>
                  <Input id="inline_customer_name" value={newCustomerName} onChange={(event) => setNewCustomerName(event.target.value)} className="bg-white" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inline_customer_phone">Telefon</Label>
                  <Input id="inline_customer_phone" value={newCustomerPhone} onChange={(event) => setNewCustomerPhone(event.target.value)} placeholder="05XX XXX XX XX" className="bg-white" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="inline_customer_email">E-posta</Label>
                  <Input id="inline_customer_email" type="email" value={newCustomerEmail} onChange={(event) => setNewCustomerEmail(event.target.value)} placeholder="ornek@posta.com" className="bg-white" />
                </div>
              </div>
            )}
          </div>

          <div className="space-y-3 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-slate-800">OCR poliçe tarama</p>
                <p className="text-xs text-muted-foreground">PDF veya görsel seçildiğinde yakalanan bilgiler doğrudan bu poliçe formuna aktarılır.</p>
              </div>
              <ScanLine className="h-5 w-5 text-stone-600" />
            </div>
            {ocrSummary && (
              <div className="rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-medium text-emerald-800">
                {ocrSummary}
              </div>
            )}
            <Input
              name="policy_pdf"
              id="policy_pdf"
              type="file"
              accept="application/pdf,image/*"
              onChange={handleOcrFileSelected}
              disabled={ocrLoading}
              className="cursor-pointer file:cursor-pointer bg-white"
            />
          </div>

          {/* 1. ROW */}
          <div className="space-y-2">
            <Label htmlFor="customer" className="text-slate-600 font-semibold">Müşteri <span className="text-red-500">*</span></Label>
            <CustomerSearchSelect
              customers={customers}
              value={selectedCustomerId}
              onChange={setSelectedCustomerId}
              placeholder="Müşteri ara..."
            />
          </div>

          {/* 2. ROW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="uretim_turu">Üretim Türü <span className="text-red-500">*</span></Label>
              <Select name="uretim_turu" required defaultValue={policyToEdit?.uretimTuru || "POLİÇEM"}>
                <SelectTrigger id="uretim_turu" className="bg-slate-50">
                  <SelectValue placeholder="Seçim yapın" />
                </SelectTrigger>
                <SelectContent>
                  {URETIM_TURLERI.map(t => <SelectItem key={t} value={t}>{t}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="branch">Poliçe Türü <span className="text-red-500">*</span></Label>
              <Select onValueChange={(val) => setSelectedBranch(val || "")} value={selectedBranch} required name="branch">
                <SelectTrigger id="branch" className="bg-slate-50">
                  <SelectValue placeholder="Branş seç...">{selectedBranch ? getBranchLabel(selectedBranch) : undefined}</SelectValue>
                </SelectTrigger>
                <SelectContent>
                  {POLICY_BRANCHES.map(b => (
                    <SelectItem key={b} value={b}>{getBranchLabel(b)}</SelectItem>
                  ))}
                  {policyTypes.filter((t: any) => !POLICY_BRANCHES.some((branch) => getBranchLabel(branch).toLocaleLowerCase("tr-TR") === String(t.name || "").toLocaleLowerCase("tr-TR"))).map((t: any) => (
                    <SelectItem key={`custom-${t.id}`} value={t.name}>{t.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {selectedBranch && (
            <div className="rounded-lg border border-stone-200 bg-stone-50 px-4 py-3 text-sm">
              <p className="font-semibold text-stone-900">{branchConfig.label} branş kuralları</p>
              <p className="mt-1 text-xs text-stone-700">
                {branchConfig.required.length > 0
                  ? "Zorunlu alanlar: " + branchConfig.required.map((item) => ({ plate: "plaka", chassis: "şasi no", uavt: "UAVT kodu", network: "network", insuredPeople: "sigortalılar", besPayment: "periyodik ödeme" })[item]).join(", ") + "."
                  : "Bu branş için ek zorunlu alan bulunmuyor."}
              </p>
            </div>
          )}

          {/* 3. ROW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="company">Sigorta Şirketi <span className="text-red-500">*</span></Label>
              <Select name="company_name" required value={selectedCompany} onValueChange={(value) => setSelectedCompany(value || "")}>
                <SelectTrigger id="company" className="bg-slate-50">
                  <SelectValue placeholder="Şirket seç..." />
                </SelectTrigger>
                <SelectContent>
                  {selectedCompany && !companies.some((c) => c.name === selectedCompany) && (
                    <SelectItem value={selectedCompany}>{selectedCompany}</SelectItem>
                  )}
                  {companies.map(c => (
                    <SelectItem key={c.id} value={c.name}>{c.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="sigorta_ettiren">Sigorta Ettiren</Label>
              <Input name="sigorta_ettiren" id="sigorta_ettiren" placeholder="Lütfen sigorta ettiren bilgisi girin" value={sigortaEttiren} onChange={(event) => setSigortaEttiren(event.target.value)} className="bg-slate-50 border-slate-200" />
            </div>
          </div>

          {/* 4. ROW */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="referans_kaynagi">Referans Kaynağı</Label>
              <Select name="referans_kaynagi" defaultValue={policyToEdit?.referansKaynagi}>
                <SelectTrigger id="referans_kaynagi" className="bg-slate-50">
                  <SelectValue placeholder="Referans kaynağı seçin..." />
                </SelectTrigger>
                <SelectContent>
                  {REFERANS_KAYNAKLARI.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="policyno">Poliçe No <span className="text-red-500">*</span></Label>
              <Input name="policyno" id="policyno" placeholder="Poliçe no..." required value={policyNo} onChange={(event) => setPolicyNo(event.target.value)} className="bg-slate-50" />
            </div>
          </div>

          {/* 4.5 ROW - Satış Temsilcisi */}
          <div className="space-y-2">
            <Label className="text-slate-600 font-semibold" htmlFor="satis_temsilcisi">Satış Temsilcisi</Label>
            {!showNewRepInput ? (
              <Select value={selectedRep} onValueChange={(val) => {
                if (val === NEW_REP_VALUE) {
                  setShowNewRepInput(true);
                } else if (val) {
                  setSelectedRep(val);
                }
              }}>
                <SelectTrigger id="satis_temsilcisi" className="bg-slate-50">
                  <SelectValue placeholder="Temsilci seçin..." />
                </SelectTrigger>
                <SelectContent>
                  {/* Kullanıcılar */}
                  {users.length > 0 && users.map(u => (
                    <SelectItem key={`user-${u.id}`} value={u.name}>{u.name} (Kullanıcı)</SelectItem>
                  ))}
                  {/* Harici satış temsilcileri */}
                  {salesReps.length > 0 && salesReps.map(r => (
                    <SelectItem key={`rep-${r.id}`} value={r.name}>{r.name}</SelectItem>
                  ))}
                  <SelectItem value={NEW_REP_VALUE}>
                    <span className="flex items-center gap-1 text-stone-900"><Plus className="h-3 w-3" /> Yeni Temsilci Ekle</span>
                  </SelectItem>
                </SelectContent>
              </Select>
            ) : (
              <div className="flex gap-2">
                <Input
                  value={newRepName}
                  onChange={(e) => setNewRepName(e.target.value)}
                  placeholder="Yeni temsilci adı..."
                  className="bg-slate-50 flex-1"
                  autoFocus
                />
                <Button type="button" size="sm" className="h-10 bg-stone-900 hover:bg-stone-800" onClick={async () => {
                  if (!newRepName.trim()) return;
                  try {
                    await addSalesRep({ name: newRepName.trim() });
                    setSelectedRep(newRepName.trim());
                    setNewRepName("");
                    setShowNewRepInput(false);
                    toast.success("Temsilci eklendi.");
                  } catch (e: any) {
                    toast.error("Hata: " + e.message);
                  }
                }}>
                  <Plus className="h-4 w-4" />
                </Button>
                <Button type="button" size="sm" variant="outline" className="h-10" onClick={() => { setShowNewRepInput(false); setNewRepName(""); }}>
                  İptal
                </Button>
              </div>
            )}
          </div>

          {/* 4.6 ROW - Tali Acente (iş paylaşımı / karşılıklı komisyon) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="tali_acente">Tali Acente <span className="text-xs font-normal text-muted-foreground">(opsiyonel)</span></Label>
              <Select value={selectedTaliAcente || "none"} onValueChange={(val) => setSelectedTaliAcente(!val || val === "none" ? "" : val)}>
                <SelectTrigger id="tali_acente" className="bg-slate-50">
                  <SelectValue placeholder="Tali acente seçin..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="none">Yok (kendi üretimimiz)</SelectItem>
                  {subAgencies.map((a) => (
                    <SelectItem key={a.id} value={a.id}>{a.name}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="tali_komisyon">Tali Acente Komisyon Payı (%)</Label>
              <Input
                id="tali_komisyon"
                value={taliAcenteCommission}
                onChange={(e) => setTaliAcenteCommission(e.target.value)}
                placeholder="ör. 50"
                inputMode="decimal"
                disabled={!selectedTaliAcente}
                className="bg-slate-50"
              />
            </div>
          </div>

          {/* 5. ROW (Dates & Conditional Fields) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t pt-4 border-slate-100">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="issuedate">Tanzim Tarihi <span className="text-red-500">*</span></Label>
              <DateInput id="issuedate" value={issueDate} onChange={setIssueDate} required className="bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="startdate">Başlangıç Tarihi <span className="text-red-500">*</span></Label>
              <DateInput id="startdate" value={startDate} onChange={handleStartDateChange} required className="bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="enddate">Bitiş Tarihi <span className="text-red-500">*</span></Label>
              <DateInput id="enddate" value={endDate} onChange={setEndDate} required className="bg-slate-50" />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            {selectedBranch === "dask" || selectedBranch === "konut" || selectedBranch === "isyeri" ? (
               <div className="space-y-2">
                 <Label className="text-slate-600 font-semibold" htmlFor="uavt">UAVT Kodu <span className="text-red-500">*</span></Label>
                 <Input name="uavt" id="uavt" placeholder="UAVT Adres Kodunu girin..." value={uavt} onChange={(event) => setUavt(event.target.value)} className="bg-slate-50" />
               </div>
            ) : null}
            {selectedBranch === "kasko" || selectedBranch === "trafik" || selectedBranch === "kisa_trafik" || selectedBranch === "imm" ? (
               <div className="space-y-2 sm:col-span-2">
                  <Label className="text-slate-600 font-semibold" htmlFor="plaka">Poliçe Plakası <span className="text-red-500">*</span></Label>
                  {!showNewVehicle ? (
                    <div className="flex gap-2">
                      <div className="flex-1">
                        <Select value={selectedPlaka} onValueChange={(val) => {
                          if (val === "__new_vehicle__") {
                            setShowNewVehicle(true);
                          } else if (val) {
                            setSelectedPlaka(val);
                          }
                        }}>
                          <SelectTrigger id="plaka" className="bg-slate-50 uppercase">
                            <SelectValue placeholder="Araç seçin..." />
                          </SelectTrigger>
                          <SelectContent>
                            {vehicles.length > 0 && vehicles.map(v => (
                              <SelectItem key={v.id} value={v.plate}>{v.plate} ({v.brand} {v.model})</SelectItem>
                            ))}
                            <SelectItem value="__new_vehicle__">
                              <span className="flex items-center gap-1 text-stone-900"><Plus className="h-3 w-3" /> Yeni Araç Ekle</span>
                            </SelectItem>
                          </SelectContent>
                        </Select>
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-3 p-3 rounded-lg border border-stone-200 bg-stone-100">
                      <p className="text-xs font-semibold text-stone-900">Yeni Araç Bilgileri</p>
                      <div className="grid grid-cols-3 gap-2">
                        <Input
                          value={newPlate}
                          onChange={(e) => setNewPlate(e.target.value.toUpperCase())}
                          placeholder="Plaka (34ABC123)"
                          className="bg-white uppercase"
                          autoFocus
                        />
                        <Input
                          value={newBrand}
                          onChange={(e) => setNewBrand(e.target.value)}
                          placeholder="Marka"
                          className="bg-white"
                        />
                        <Input
                          value={newModel}
                          onChange={(e) => setNewModel(e.target.value)}
                          placeholder="Model"
                          className="bg-white"
                        />
                      </div>
                      <div className="flex gap-2">
                        <Button type="button" size="sm" className="bg-stone-900 hover:bg-stone-800" onClick={async () => {
                          if (!newPlate.trim()) { toast.error("Plaka giriniz."); return; }
                          if (!selectedCustomerId) { toast.error("Önce müşteri seçiniz."); return; }
                          try {
                            const dup = await checkDuplicatePlate(newPlate.trim());
                            if (dup) {
                              toast.error(`Bu plaka zaten kayıtlı: ${dup.plate}`);
                              return;
                            }
                            await addVehicle({
                              customerId: selectedCustomerId,
                              plate: newPlate.trim().toUpperCase(),
                              brand: newBrand.trim(),
                              model: newModel.trim(),
                            });
                            setSelectedPlaka(newPlate.trim().toUpperCase());
                            setShowNewVehicle(false);
                            setNewPlate("");
                            setNewBrand("");
                            setNewModel("");
                            toast.success("Araç eklendi ve seçildi.");
                          } catch (e: any) {
                            toast.error("Hata: " + e.message);
                          }
                        }}>
                          <Plus className="h-4 w-4 mr-1" /> Ekle
                        </Button>
                        <Button type="button" size="sm" variant="outline" onClick={() => {
                          setShowNewVehicle(false);
                          setNewPlate("");
                          setNewBrand("");
                          setNewModel("");
                        }}>
                          İptal
                        </Button>
                      </div>
                    </div>
                  )}
                  {(selectedBranch === "kasko" || selectedBranch === "trafik" || selectedBranch === "kisa_trafik") && (
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mt-3">
                      <div className="space-y-1.5">
                        <Label className="text-slate-600 font-semibold text-xs" htmlFor="belge_seri">Belge Seri No</Label>
                        <Input
                          id="belge_seri"
                          value={documentSerial}
                          onChange={(e) => setDocumentSerial(e.target.value)}
                          placeholder="Tescil belge seri no"
                          className="bg-slate-50 font-mono"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-slate-600 font-semibold text-xs" htmlFor="motor_no">Motor No</Label>
                        <Input
                          id="motor_no"
                          value={motorNo}
                          onChange={(e) => setMotorNo(e.target.value)}
                          placeholder="Motor numarası"
                          className="bg-slate-50 font-mono"
                        />
                      </div>
                      <div className="space-y-1.5">
                        <Label className="text-slate-600 font-semibold text-xs" htmlFor="sasi_no">Şasi No {branchConfig.required.includes("chassis") && <span className="text-red-500">*</span>}</Label>
                        <Input
                          id="sasi_no"
                          value={sasiNo}
                          onChange={(e) => setSasiNo(e.target.value)}
                          placeholder="Şasi (VIN) numarası"
                          className="bg-slate-50 font-mono"
                        />
                      </div>
                    </div>
                  )}
               </div>
            ) : null}
            {selectedBranch === "bes" ? (
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full sm:col-span-2">
                 <div className="space-y-2">
                   <Label className="text-slate-600 font-semibold" htmlFor="bes_baslangic_tutari">Başlangıç Tutarı / Para Birimi</Label>
                   <Input name="bes_baslangic_tutari" id="bes_baslangic_tutari" placeholder="Örn: 100 USD veya 50.000 TL" defaultValue={policyToEdit?.besBaslangicTutari || ""} className="bg-slate-50" />
                 </div>
                 <div className="space-y-2">
                   <Label className="text-slate-600 font-semibold" htmlFor="bes_aylik_odeme">Periyodik Ödeme Tutarı <span className="text-red-500">*</span></Label>
                   <Input name="bes_aylik_odeme" id="bes_aylik_odeme" placeholder="Örn: 2000 TL veya 50 USD" defaultValue={policyToEdit?.besAylikOdeme || ""} className="bg-slate-50" />
                 </div>
               </div>
            ) : null}
            {["tss", "oss", "seyahat_saglik", "hayat", "bes"].includes(selectedBranch) ? (
               <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full sm:col-span-2">
                 {["tss", "oss"].includes(selectedBranch) && (
                   <div className="space-y-2">
                     <Label className="text-slate-600 font-semibold" htmlFor="network">Network <span className="text-red-500">*</span></Label>
                     <Select name="network" defaultValue={policyToEdit?.network}>
                       <SelectTrigger id="network" className="bg-slate-50">
                         <SelectValue placeholder="Network seç..." />
                       </SelectTrigger>
                       <SelectContent>
                         <SelectItem value="yatisli">Yatışlı (Ayakta Hariç)</SelectItem>
                         <SelectItem value="dar">Dar Network</SelectItem>
                         <SelectItem value="standart">Standart Network</SelectItem>
                         <SelectItem value="genis">Geniş Network</SelectItem>
                         <SelectItem value="diger">Diğer / Yurtdışı</SelectItem>
                       </SelectContent>
                     </Select>
                   </div>
                 )}
                 <div className="space-y-2">
                   <Label className="text-slate-600 font-semibold" htmlFor="sigortalilar">Sigortalılar <span className="text-red-500">*</span></Label>
                   <Textarea 
                     name="sigortalilar" 
                     id="sigortalilar" 
                     placeholder="Sigortali kisileri girin..." 
                     value={sigortalilar}
                     onChange={(event) => setSigortalilar(event.target.value)}
                     className="bg-slate-50 min-h-[60px]" 
                   />
                 </div>
               </div>
            ) : null}
          </div>

          <div className="space-y-4 rounded-lg border border-slate-200 bg-slate-50/60 p-4">
            <div>
              <p className="font-semibold text-slate-800">Teminat ve özel şartlar</p>
              <p className="text-xs text-muted-foreground">Branş için önerilenler: {branchConfig.suggestedCoverages.join(", ")}</p>
            </div>
            <div className="space-y-2">
              <Label htmlFor="coverage_summary">Teminat Özeti</Label>
              <Textarea id="coverage_summary" value={coverageSummary} onChange={(event) => setCoverageSummary(event.target.value)} placeholder={branchConfig.suggestedCoverages.join(", ")} className="bg-white" />
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="coverage_limit">Teminat Limiti</Label>
                <Input id="coverage_limit" value={coverageLimit} onChange={(event) => setCoverageLimit(event.target.value)} placeholder="Örn: 5.000.000 ₺" className="bg-white" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="deductible">Muafiyet / Özel Şart</Label>
                <Input id="deductible" value={deductible} onChange={(event) => setDeductible(event.target.value)} placeholder="Örn: Muafiyetsiz veya %2" className="bg-white" />
              </div>
            </div>
          </div>

          <div className="space-y-2 border-t pt-4 border-slate-100">
            <Label className="text-slate-600 font-semibold" htmlFor="policy_note">Poliçe Notu / Açıklama</Label>
            <Textarea 
              name="policy_note" 
              id="policy_note" 
              placeholder="Poliçe ile ilgili eklemek istediğiniz kısa notlar veya açıklamalar..." 
              value={policyNote}
              onChange={(event) => setPolicyNote(event.target.value)}
              className="bg-slate-50 min-h-[60px]" 
            />
          </div>

          {/* 6. ROW */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 border-t pt-4 border-slate-100">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="premium">Brüt Prim <span className="text-red-500">*</span></Label>
              <Input name="premium" id="premium" value={brutPrim} onChange={(e) => setBrutPrim(e.target.value)} placeholder="0,00" required className="bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="netpremium">Net Prim <span className="text-red-500">*</span></Label>
              <Input name="netpremium" id="netpremium" value={netPrim} onChange={(e) => setNetPrim(e.target.value)} placeholder="0,00" required className="bg-slate-50" />
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="commission">Komisyon Oranı (%) <span className="text-red-500">*</span></Label>
              <Input name="commission" id="commission" value={commissionRate} onChange={(e) => setCommissionRate(e.target.value)} placeholder="0" required className="bg-slate-50" />
            </div>
          </div>

          {/* Komisyon Dağılımı */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 rounded-lg border border-slate-200 bg-slate-50/70 p-3">
            <div>
              <div className="text-[10px] uppercase tracking-wide text-slate-500 font-semibold">Net Komisyon</div>
              <div className="text-sm font-bold text-slate-700">{breakdown.netKomisyon.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wide text-emerald-600 font-semibold">Hakediş (%70)</div>
              <div className="text-sm font-bold text-emerald-700">{breakdown.hakedis.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺</div>
            </div>
            <div>
              <div className="text-[10px] uppercase tracking-wide text-stone-500 font-semibold">Ofis Payı (%30)</div>
              <div className="text-sm font-bold text-stone-700">{breakdown.ofisPayi.toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺</div>
            </div>
          </div>

          {/* Ödeme Türü */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t pt-4 border-slate-100">
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold">Ödeme Türü <span className="text-red-500">*</span></Label>
              <Select value={paymentType} onValueChange={(v) => v && setPaymentType(v)}>
                <SelectTrigger className="bg-slate-50">
                  <SelectValue placeholder="Ödeme türü seçin..." />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="nakit">Nakit</SelectItem>
                  <SelectItem value="kart">Müşteri Kartı</SelectItem>
                  <SelectItem value="ofis_karti">Ofis Kartı</SelectItem>
                  <SelectItem value="borc">Borç (Sonra Tahsil)</SelectItem>
                </SelectContent>
              </Select>
            </div>
            <div className="space-y-2">
              <Label className="text-slate-600 font-semibold" htmlFor="installment_count">Taksit Sayısı</Label>
              <Input id="installment_count" type="number" min="1" max="24" value={installmentCount} onChange={(event) => setInstallmentCount(event.target.value)} className="bg-slate-50" />
              <p className="text-xs text-muted-foreground">İlk vade başlangıç tarihi, sonraki vadeler aylık oluşturulur.</p>
            </div>
            {paymentType === "borc" && (
              <div className="space-y-2">
                <Label className="text-slate-600 font-semibold" htmlFor="paid_amount">Peşin Ödenen Tutar (Opsiyonel)</Label>
                <Input id="paid_amount" value={paidAmount} onChange={(e) => setPaidAmount(e.target.value)} placeholder="0,00" className="bg-slate-50" />
                <p className="text-xs text-slate-500">
                  Kalan Borç: <span className="font-semibold text-rose-600">
                    {Math.max(parseTRCurrency(brutPrim || "0") - parseTRCurrency(paidAmount || "0"), 0).toLocaleString("tr-TR", { minimumFractionDigits: 2 })} ₺
                  </span>
                </p>
              </div>
            )}
          </div>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 pt-2 pb-2">
            <div className="flex items-center space-x-2">
              <input type="checkbox" id="is_zeyil" name="is_zeyil" defaultChecked={policyToEdit?.isZeyil} className="h-4 w-4 rounded border-gray-300 text-stone-900 focus:ring-stone-500" />
              <label htmlFor="is_zeyil" className="text-sm font-medium text-slate-700 cursor-pointer">
                Zeyil olarak kaydet
              </label>
            </div>
            <div className="flex items-center space-x-2 bg-emerald-50 px-3 py-1.5 rounded-full border border-emerald-100">
              <input type="checkbox" id="is_lifelong_commission" name="is_lifelong_commission" defaultChecked={policyToEdit?.isLifelongCommission} className="h-4 w-4 rounded border-emerald-300 text-emerald-600 focus:ring-emerald-500" />
              <label htmlFor="is_lifelong_commission" className="text-xs font-semibold text-emerald-700 cursor-pointer">
                Uzun Vadeli Komisyon (Hayat/BES)
              </label>
            </div>
          </div>

          <div className="space-y-2">
            <Label className="text-slate-600 font-semibold flex items-center gap-2">
              <UploadCloud className="h-4 w-4" /> Poliçe PDF (Opsiyonel)
            </Label>
            {policyToEdit?.pdfURL && (
              <div className="text-xs flex items-center gap-2 text-emerald-700 bg-emerald-50 px-2 py-1 rounded border border-emerald-200">
                <FileText className="h-3 w-3" />
                Mevcut PDF: <a href={policyToEdit.pdfURL} target="_blank" rel="noopener noreferrer" className="underline font-medium">Görüntüle</a>
              </div>
            )}
            <p className="text-[10px] text-muted-foreground">OCR tarama alanında seçilen PDF poliçe kaydına da bağlanır. {policyToEdit?.pdfURL ? "Yeni dosya seçerseniz eskisi değişir." : ""}</p>
          </div>

          <DialogFooter className="mt-6 border-t pt-4">
            <Button type="button" variant="outline" onClick={() => setDialogOpen(false)} disabled={loading} className="w-24 border-slate-200 shadow-sm">
              Vazgeç
            </Button>
            <Button type="submit" disabled={loading} className="w-24 bg-stone-900 hover:bg-stone-800 text-white shadow-sm">
              {loading ? "..." : "Kaydet"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
