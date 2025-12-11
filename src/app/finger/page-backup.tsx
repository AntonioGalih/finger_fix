"use client"

import React from "react"
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table"
import { Input } from "@/components/ui/input"
import { Button } from "@/components/ui/button"
import { Badge } from "@/components/ui/badge"
import { Fingerprint, Users, RefreshCw, Check, Loader2, Monitor, Search } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { getMembers, getActiveDevices, startRegistration, getCommandStatus, saveBiometricData, type Member, type Device } from "@/action/fingerprint"
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog"
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group"
import { Label } from "@/components/ui/label"

interface FingerButtonProps {
  fingerNumber: 1 | 2
  isRegistered: boolean
  onRegister: (deviceCode: string) => Promise<boolean>
  memberName: string
  memberId: number
}

function FingerButton({ fingerNumber, isRegistered, onRegister, memberName, memberId }: FingerButtonProps) {
  const [isLoading, setIsLoading] = React.useState(false)
  const [showConfirmDialog, setShowConfirmDialog] = React.useState(false)
  const [showDeviceDialog, setShowDeviceDialog] = React.useState(false)
  const [devices, setDevices] = React.useState<Device[]>([])
  const [selectedDevice, setSelectedDevice] = React.useState<string>("")
  const [loadingDevices, setLoadingDevices] = React.useState(false)

  React.useEffect(() => {
    const saved = localStorage.getItem("selected_fingerprint_device")
    if (saved) {
      setSelectedDevice(saved)
    }
  }, [])

  const loadDevices = async () => {
    setLoadingDevices(true)
    const result = await getActiveDevices()
    if (result.success) {
      setDevices(result.data)
    }
    setLoadingDevices(false)
  }

  const handleRegister = async (deviceCode: string) => {
    setIsLoading(true)
    try {
      const success = await onRegister(deviceCode)
      if (success) {
        localStorage.setItem("selected_fingerprint_device", deviceCode)
      }
      return success
    } finally {
      setIsLoading(false)
    }
  }

  const handleClick = async () => {
    if (isRegistered) {
      setShowConfirmDialog(true)
      return
    }
    
    await loadDevices()
    setShowDeviceDialog(true)
  }

  const handleConfirmReRegister = async () => {
    setShowConfirmDialog(false)
    await loadDevices()
    setShowDeviceDialog(true)
  }

  const handleDeviceSelect = async () => {
    if (!selectedDevice) return
    setShowDeviceDialog(false)
    await handleRegister(selectedDevice)
  }

  return (
    <>
      <Button
        variant={isRegistered ? "default" : "outline"}
        size="sm"
        onClick={handleClick}
        disabled={isLoading}
        className={cn(
          "gap-2 transition-all duration-300",
          isRegistered
            ? "bg-green-600 hover:bg-green-700 text-white border-green-600"
            : "hover:bg-primary hover:text-primary-foreground hover:border-primary",
          isLoading && "bg-primary/10 border-primary"
        )}
      >
        {isLoading ? (
          <>
            <Loader2 className="w-4 h-4 animate-spin" />
            Menunggu...
          </>
        ) : isRegistered ? (
          <>
            <Check className="w-4 h-4" />
            Terdaftar
          </>
        ) : (
          <>
            <Fingerprint className="w-4 h-4" />
            Finger {fingerNumber}
          </>
        )}
      </Button>

      {/* Dialog: Pilih Mesin */}
      <Dialog open={showDeviceDialog} onOpenChange={setShowDeviceDialog}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Monitor className="w-5 h-5 text-primary" />
              Pilih Mesin Fingerprint
            </DialogTitle>
            <DialogDescription>
              Pilih mesin fingerprint untuk mendaftarkan sidik jari {memberName}.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-4">
            {loadingDevices ? (
              <div className="flex items-center justify-center py-8">
                <Loader2 className="w-6 h-6 animate-spin text-primary" />
                <span className="ml-2 text-sm text-muted-foreground">Memuat daftar mesin...</span>
              </div>
            ) : devices.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>Tidak ada mesin fingerprint yang aktif.</p>
              </div>
            ) : (
              <RadioGroup value={selectedDevice} onValueChange={setSelectedDevice}>
                {devices.map((device) => (
                  <div
                    key={device.device_code}
                    className="flex items-center space-x-3 p-3 rounded-lg border hover:bg-muted/50 transition-colors"
                  >
                    <RadioGroupItem value={device.device_code} id={device.device_code} />
                    <Label htmlFor={device.device_code} className="flex-1 cursor-pointer">
                      <div className="font-medium">{device.device_name}</div>
                      {device.location && (
                        <div className="text-xs text-muted-foreground mt-0.5">
                          📍 {device.location}
                        </div>
                      )}
                    </Label>
                  </div>
                ))}
              </RadioGroup>
            )}
          </div>

          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={() => setShowDeviceDialog(false)}>
              Batal
            </Button>
            <Button onClick={handleDeviceSelect} disabled={!selectedDevice || isLoading}>
              Lanjutkan
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Dialog: Konfirmasi Re-Register */}
      <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Konfirmasi Re-Register Sidik Jari</AlertDialogTitle>
            <AlertDialogDescription>
              Sidik jari {fingerNumber} untuk {memberName} sudah terdaftar. 
              Apakah Anda yakin ingin mendaftarkan ulang?
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Batal</AlertDialogCancel>
            <AlertDialogAction onClick={handleConfirmReRegister}>
              Ya, Daftar Ulang
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </>
  )
}

export default function FingerPage() {
  const [members, setMembers] = React.useState<Member[]>([])
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)

  const fetchMembers = async () => {
    setIsLoading(true)
    const result = await getMembers()
    if (result.success) {
      setMembers(result.data)
    } else {
      toast.error(result.message || "Gagal memuat data members")
    }
    setIsLoading(false)
  }

  React.useEffect(() => {
    fetchMembers()
  }, [])

  const filteredMembers = members.filter(
    (member) =>
      member.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (member.phone && member.phone.toLowerCase().includes(searchQuery.toLowerCase())) ||
      (member.email && !member.email.endsWith('@fingerprint.local') && 
       member.email.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  const handleRegister = async (
    memberId: number,
    userId: string,
    memberName: string,
    deviceCode: string,
    fingerNumber: 1 | 2
  ): Promise<boolean> => {
    try {
      console.log('=== STARTING FINGERPRINT REGISTRATION ===');
      console.log('Member ID:', memberId);
      console.log('User ID (UUID):', userId);
      console.log('Member Name:', memberName);
      console.log('Device Code:', deviceCode);
      console.log('Finger Number:', fingerNumber);

      // Validasi UUID format
      if (!userId || userId === '') {
        toast.error('User ID tidak valid. Member belum memiliki user profile.');
        return false;
      }

      // 1. Start registration - Kirim command ke device_commands
      console.log('Sending registration command to device_commands table...');
      const result = await startRegistration(deviceCode, userId, memberName, memberId, fingerNumber)
      
      if (!result.success) {
        console.error('Registration failed:', result.message);
        toast.error(result.message)
        return false
      }

      console.log('Command sent successfully, command ID:', result.commandId);
      toast.info(result.message)

      // 2. Wait for completion
      const commandId = result.commandId!
      const completionResult = await waitForRegistrationComplete(commandId, 120000)

      if (completionResult.success) {
        // 3. Save biometric data
        const saveResult = await saveBiometricData(memberId, fingerNumber)

        if (!saveResult.success) {
          toast.error("Registrasi berhasil di mesin, tapi gagal simpan ke database")
          return false
        }

        // 4. Update local state
        setMembers((prev) =>
          prev.map((member) =>
            member.id === memberId
              ? {
                  ...member,
                  [`finger${fingerNumber}_registered` as keyof Member]: true,
                }
              : member
          )
        )

        toast.success(completionResult.message)
        return true
      } else {
        toast.error(completionResult.message)
        return false
      }
    } catch (error: any) {
      toast.error(error.message || "Terjadi kesalahan")
      return false
    }
  }

  // Poll for registration completion
  const waitForRegistrationComplete = async (
    commandId: number,
    timeoutMs: number = 120000
  ): Promise<{ success: boolean; message: string }> => {
    console.log('=== WAITING FOR REGISTRATION COMPLETION ===');
    console.log('Command ID:', commandId);
    console.log('Timeout:', timeoutMs / 1000, 'seconds');

    const startTime = Date.now()
    const pollInterval = 1000
    let pollCount = 0

    while (Date.now() - startTime < timeoutMs) {
      pollCount++
      const elapsed = Math.floor((Date.now() - startTime) / 1000)
      
      console.log(`[Poll ${pollCount}] Checking command status... (${elapsed}s elapsed)`);
      
      const statusResult = await getCommandStatus(commandId)

      if (!statusResult.success || !statusResult.data) {
        console.error('Failed to get command status:', statusResult.message);
        return { success: false, message: 'Tidak dapat mengecek status' }
      }

      const status = statusResult.data
      console.log(`[Poll ${pollCount}] Status:`, status.status);

      if (status.status === 'EXECUTED') {
        console.log('✅ Registration COMPLETED successfully!');
        return { 
          success: true, 
          message: 'Registrasi berhasil! Sidik jari telah tersimpan di mesin.' 
        }
      }

      if (status.status === 'FAILED') {
        console.error('❌ Registration FAILED:', status.error_message);
        return { 
          success: false, 
          message: status.error_message || 'Registrasi gagal' 
        }
      }

      // Still PENDING
      if (pollCount % 5 === 0) {
        console.log(`⏳ Still waiting... (${elapsed}s / ${timeoutMs / 1000}s)`);
      }

      await new Promise(resolve => setTimeout(resolve, pollInterval))
    }

    console.error('⏱️ TIMEOUT: Mesin tidak merespon dalam waktu yang ditentukan');
    return { 
      success: false, 
      message: 'Timeout: Mesin tidak merespon dalam 120 detik' 
    }
  }

  const registeredCount = members.filter(
    (m) => m.finger1_registered && m.finger2_registered
  ).length

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 w-full">
      <div className="w-full space-y-6 min-w-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Fingerprint className="w-8 h-8" />
              Fingerprint Registration
            </h1>
            <p className="text-muted-foreground">
              Manage fingerprint registrations for attendance device
            </p>
          </div>
        </div>

        {/* Stats and Search */}
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex items-center gap-3 px-4 py-3 bg-card rounded-lg shadow-sm border">
            <div className="p-2 rounded-lg bg-primary/10">
              <Users className="w-5 h-5 text-primary" />
            </div>
            <div>
              <p className="text-sm text-muted-foreground">Total Terdaftar Lengkap</p>
              <p className="text-xl font-semibold">
                {registeredCount} <span className="text-muted-foreground font-normal text-sm">/ {members.length}</span>
              </p>
            </div>
          </div>

          <div className="flex gap-2 w-full sm:w-auto">
            <Button
              variant="outline"
              size="icon"
              onClick={fetchMembers}
              disabled={isLoading}
            >
              <RefreshCw className={cn("w-4 h-4", isLoading && "animate-spin")} />
            </Button>
            <div className="relative flex-1 sm:w-80">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <Input
                placeholder="Cari nama, phone, atau email..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10"
              />
            </div>
          </div>
        </div>

        {/* Table */}
        <div className="bg-card rounded-xl shadow-sm border overflow-hidden">
          <Table>
            <TableHeader>
              <TableRow className="bg-muted/50 hover:bg-muted/50">
                <TableHead className="font-semibold w-16">No</TableHead>
                <TableHead className="font-semibold">Nama Lengkap</TableHead>
                <TableHead className="font-semibold">No. HP</TableHead>
                <TableHead className="font-semibold">Kelas</TableHead>
                <TableHead className="font-semibold text-center">Jari 1</TableHead>
                <TableHead className="font-semibold text-center">Jari 2</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {isLoading ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12">
                    <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2" />
                    Memuat data...
                  </TableCell>
                </TableRow>
              ) : filteredMembers.length === 0 ? (
                <TableRow>
                  <TableCell colSpan={6} className="text-center py-12 text-muted-foreground">
                    {searchQuery ? "Tidak ada data yang ditemukan" : "Belum ada member terdaftar"}
                  </TableCell>
                </TableRow>
              ) : (
                filteredMembers.map((member, index) => (
                  <TableRow
                    key={member.id}
                    className={cn(
                      "transition-colors",
                      index % 2 === 0 ? "bg-background" : "bg-muted/30",
                      "hover:bg-primary/5"
                    )}
                  >
                    <TableCell className="font-medium text-muted-foreground">
                      {index + 1}
                    </TableCell>
                    <TableCell className="font-medium">
                      <div>{member.full_name}</div>
                      {member.email && !member.email.endsWith('@fingerprint.local') && (
                        <div className="text-xs text-muted-foreground">{member.email}</div>
                      )}
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground">
                      {member.phone}
                    </TableCell>
                    <TableCell>
                      <span className="text-sm text-muted-foreground">
                        {member.department_name}
                      </span>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex justify-center">
                        <FingerButton
                          fingerNumber={1}
                          isRegistered={member.finger1_registered}
                          onRegister={(deviceCode) => 
                            handleRegister(
                              member.id,
                              member.user_id,
                              member.full_name,
                              deviceCode,
                              1
                            )
                          }
                          memberName={member.full_name}
                          memberId={member.id}
                        />
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex justify-center">
                        <FingerButton
                          fingerNumber={2}
                          isRegistered={member.finger2_registered}
                          onRegister={(deviceCode) => 
                            handleRegister(
                              member.id,
                              member.user_id,
                              member.full_name,
                              deviceCode,
                              2
                            )
                          }
                          memberName={member.full_name}
                          memberId={member.id}
                        />
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>
      </div>
    </div>
  )
}
