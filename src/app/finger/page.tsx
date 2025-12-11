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
import { Fingerprint, Users, RefreshCw, Search, Check, Loader2, Monitor } from "lucide-react"
import { toast } from "sonner"
import { cn } from "@/lib/utils"
import { createClient } from "@/utils/supabase/client"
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
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select"

interface Device {
  device_code: string
  device_name: string
  location: string | null
  organization_id?: number  // Optional for validation
}

interface Member {
  id: number
  user_id: string
  full_name: string
  phone: string | null
  email: string | null
  department_name: string | null
  finger1_registered: boolean
  finger2_registered: boolean
}

export default function FingerPageSimple() {
  const [members, setMembers] = React.useState<Member[]>([])
  const [searchQuery, setSearchQuery] = React.useState("")
  const [isLoading, setIsLoading] = React.useState(true)
  const [devices, setDevices] = React.useState<Device[]>([])
  const [selectedDevice, setSelectedDevice] = React.useState("")
  const [loadingDevices, setLoadingDevices] = React.useState(false)
  const [mounted, setMounted] = React.useState(false)

  // Fetch devices on mount
  const fetchDevices = async () => {
    setLoadingDevices(true)
    try {
      const supabase = createClient()

      // Get current user's organization
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError) {
        console.error('User error:', userError)
        setLoadingDevices(false)
        return
      }
      
      if (!user) {
        console.log('No user logged in')
        setLoadingDevices(false)
        return
      }

      const { data: member, error: memberError } = await supabase
        .from("organization_members")
        .select("organization_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (memberError) {
        console.error('Member error:', memberError)
        setLoadingDevices(false)
        return
      }

      if (!member) {
        console.log('User not in organization')
        setLoadingDevices(false)
        return
      }

      console.log('✅ Fetching devices for organization:', member.organization_id)

      // IMPORTANT: Filter by organization_id untuk data isolation
      // Hanya tampilkan devices dari organization user yang login
      const { data, error } = await supabase
        .from('attendance_devices')
        .select('device_code, device_name, location, organization_id')
        .eq('is_active', true)
        .eq('device_type_id', 8) // Fingerprint ESP32
        .eq('organization_id', member.organization_id)  // ✅ CRITICAL: Filter by organization!
        .order('device_name')

      if (error) {
        console.error('❌ Error loading devices:', error)
        toast.error(`Error loading devices: ${error.message}`)
        setLoadingDevices(false)
        return
      }

      console.log('✅ Devices loaded:', data?.length || 0, 'devices')

      // VALIDATION: Pastikan semua devices dari organization yang benar
      if (data && data.length > 0) {
        const invalidDevices = data.filter((d: any) => d.organization_id !== member.organization_id)
        if (invalidDevices.length > 0) {
          console.error('❌ SECURITY WARNING: Found devices from different organization!', invalidDevices)
          toast.error("Security error: Invalid devices detected")
          setLoadingDevices(false)
          return
        }
        console.log('✅ All devices validated for organization:', member.organization_id)
      }

      // VALIDATION: Filter out devices with invalid device_code
      const validDevices = (data || []).filter((d: any) => {
        if (!d.device_code || d.device_code.trim() === '') {
          console.warn('⚠️ Device with empty device_code found:', d)
          return false
        }
        return true
      })

      if (validDevices.length !== (data || []).length) {
        console.warn(`⚠️ Filtered out ${(data || []).length - validDevices.length} invalid devices`)
      }

      setDevices(validDevices)
      
      // Auto-select first device (only on client side)
      if (validDevices && validDevices.length > 0) {
        if (typeof window !== 'undefined') {
          const saved = localStorage.getItem("selected_fingerprint_device")
          if (saved && validDevices.find(d => d.device_code === saved)) {
            setSelectedDevice(saved)
            console.log('✅ Restored saved device:', saved)
          } else {
            setSelectedDevice(validDevices[0].device_code)
            console.log('✅ Auto-selected first device:', validDevices[0].device_code)
          }
        } else {
          setSelectedDevice(validDevices[0].device_code)
        }
      } else {
        console.warn('⚠️ No valid devices found')
      }
    } catch (error: any) {
      console.error('Fetch devices error:', error)
      toast.error(`Failed to load devices: ${error.message}`)
    } finally {
      setLoadingDevices(false)
    }
  }

  const fetchMembers = async () => {
    setIsLoading(true)
    try {
      const supabase = createClient()

      console.log('=== FETCHING MEMBERS ===')

      // Get current user
      const { data: { user }, error: userError } = await supabase.auth.getUser()
      if (userError) {
        console.error("User error:", userError)
        toast.error("Failed to get user")
        setIsLoading(false)
        return
      }
      
      if (!user) {
        console.error("No user logged in")
        toast.error("User not logged in")
        setIsLoading(false)
        return
      }

      console.log('User ID:', user.id)

      // Get organization_id
      const { data: member, error: memberError } = await supabase
        .from("organization_members")
        .select("organization_id")
        .eq("user_id", user.id)
        .maybeSingle()

      if (memberError) {
        console.error("Member error:", memberError)
        toast.error("Failed to get organization")
        setIsLoading(false)
        return
      }

      if (!member) {
        console.error("User not in organization")
        toast.error("User not in organization")
        setIsLoading(false)
        return
      }

      const orgId = member.organization_id
      console.log('✅ Organization ID:', orgId)
      console.log('✅ Fetching members for organization:', orgId)

      // IMPORTANT: Filter by organization_id untuk data isolation
      // Hanya tampilkan members dari organization user yang login
      const { data: membersData, error: membersError } = await supabase
        .from('organization_members')
        .select(`
          id,
          user_id,
          department_id,
          organization_id,
          user_profiles (
            first_name,
            last_name,
            display_name,
            email,
            phone
          )
        `)
        .eq('is_active', true)
        .eq('organization_id', orgId)  // ✅ CRITICAL: Filter by organization!

      if (membersError) {
        console.error('❌ Error fetching members:', membersError)
        toast.error(membersError.message)
        setIsLoading(false)
        return
      }

      console.log('✅ Members fetched:', membersData?.length || 0)

      // VALIDATION: Pastikan semua members dari organization yang benar
      if (membersData && membersData.length > 0) {
        const invalidMembers = membersData.filter((m: any) => m.organization_id !== orgId)
        if (invalidMembers.length > 0) {
          console.error('❌ SECURITY WARNING: Found members from different organization!', invalidMembers)
          toast.error("Security error: Invalid data detected")
          setIsLoading(false)
          return
        }
      }

      // Get departments (hanya dari organization ini)
      const { data: departments, error: deptError } = await supabase
        .from('departments')
        .select('id, name')
        .eq('organization_id', orgId)  // ✅ CRITICAL: Filter by organization!

      if (deptError) {
        console.warn('⚠️ Departments error:', deptError.message)
        // Continue without departments - not critical
      }

      console.log('✅ Departments fetched:', departments?.length || 0)

      const deptMap = new Map(departments?.map((d: any) => [d.id, d.name]) || [])

      // Get biometric data for all members (with error handling)
      const memberIds = membersData?.map((m: any) => m.id) || []
      let biometricData: any[] = []
      
      if (memberIds.length > 0) {
        try {
          const { data: bioData, error: bioError } = await supabase
            .from('biometric_data')
            .select('organization_member_id, finger_number')
            .in('organization_member_id', memberIds)
            .eq('biometric_type', 'fingerprint')
            .eq('is_active', true)
          
          if (bioError) {
            console.warn('Biometric data not available:', bioError.message)
            // Continue without biometric data
          } else {
            biometricData = bioData || []
          }
        } catch (bioErr) {
          console.warn('Biometric data table might not exist, continuing without it')
        }
      }

      // Create finger status map
      const fingerMap = new Map<number, Set<number>>()
      biometricData.forEach((bio: any) => {
        if (!fingerMap.has(bio.organization_member_id)) {
          fingerMap.set(bio.organization_member_id, new Set())
        }
        fingerMap.get(bio.organization_member_id)?.add(bio.finger_number)
      })

      // Transform data
      const transformedMembers = membersData?.map((m: any) => {
        const profile = m.user_profiles
        let fullName = 'No Name'
        
        if (profile) {
          if (profile.display_name) {
            fullName = profile.display_name
          } else if (profile.first_name || profile.last_name) {
            fullName = `${profile.first_name || ''} ${profile.last_name || ''}`.trim()
          }
        }

        const fingers = fingerMap.get(m.id) || new Set()

        return {
          id: m.id,
          user_id: m.user_id,
          full_name: fullName,
          phone: profile?.phone || 'No Phone',
          email: profile?.email || null,
          department_name: deptMap.get(m.department_id) || 'No Department',
          finger1_registered: fingers.has(1),
          finger2_registered: fingers.has(2)
        }
      }) || []

      console.log('✅ Members transformed:', transformedMembers.length)
      console.log('📊 SUMMARY:')
      console.log(`   - Organization ID: ${orgId}`)
      console.log(`   - Total Members: ${transformedMembers.length}`)
      console.log(`   - Finger 1 Registered: ${transformedMembers.filter(m => m.finger1_registered).length}`)
      console.log(`   - Finger 2 Registered: ${transformedMembers.filter(m => m.finger2_registered).length}`)
      console.log(`   - Both Registered: ${transformedMembers.filter(m => m.finger1_registered && m.finger2_registered).length}`)
      
      setMembers(transformedMembers)
      
      if (transformedMembers.length === 0) {
        toast.info("No members found in your organization")
      }
    } catch (error: any) {
      console.error('❌ Fetch error:', error)
      toast.error(error.message || "Failed to fetch members")
    } finally {
      setIsLoading(false)
    }
  }

  // Set mounted to true on client side
  React.useEffect(() => {
    setMounted(true)
  }, [])

  React.useEffect(() => {
    if (mounted) {
      fetchDevices()
      fetchMembers()
    }
  }, [mounted])

  // Save selected device to localStorage (only on client)
  React.useEffect(() => {
    if (mounted && selectedDevice) {
      localStorage.setItem("selected_fingerprint_device", selectedDevice)
    }
  }, [selectedDevice, mounted])

  const filteredMembers = members.filter(
    (member) =>
      member.full_name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      (member.phone && member.phone.toLowerCase().includes(searchQuery.toLowerCase()))
  )

  // State untuk dialog dan registrasi
  const [showConfirmDialog, setShowConfirmDialog] = React.useState(false)
  const [registeringMember, setRegisteringMember] = React.useState<{ member: Member; fingerNumber: 1 | 2 } | null>(null)
  const [isRegistering, setIsRegistering] = React.useState(false)

  // Handle button click
  const handleFingerClick = async (member: Member, fingerNumber: 1 | 2) => {
    // Validasi device sudah dipilih
    if (!selectedDevice) {
      toast.error("Pilih mesin fingerprint terlebih dahulu")
      return
    }

    const isRegistered = fingerNumber === 1 ? member.finger1_registered : member.finger2_registered
    
    if (isRegistered) {
      // Jika sudah registered, tanya konfirmasi re-register
      setRegisteringMember({ member, fingerNumber })
      setShowConfirmDialog(true)
    } else {
      // Langsung register tanpa dialog
      await handleRegister(member, fingerNumber)
    }
  }

  // Confirm re-register
  const handleConfirmReRegister = async () => {
    setShowConfirmDialog(false)
    if (registeringMember) {
      await handleRegister(registeringMember.member, registeringMember.fingerNumber)
    }
  }

  // Execute registration
  const handleRegister = async (member: Member, fingerNumber: 1 | 2) => {
    if (!selectedDevice) {
      toast.error("Pilih mesin fingerprint terlebih dahulu")
      return
    }

    setIsRegistering(true)

    try {
      console.log('=== STARTING REGISTRATION ===')
      console.log('Member:', member.full_name, '| User ID:', member.user_id)
      console.log('Device:', selectedDevice, '| Finger:', fingerNumber)

      const supabase = createClient()

      // 1. Insert command
      const payload = {
        user_id: member.user_id,
        name: member.full_name
      }

      const { data: command, error: insertError } = await supabase
        .from('device_commands')
        .insert({
          device_code: selectedDevice,
          command_type: 'REGISTER',
          payload: payload,
          status: 'PENDING'
        })
        .select()
        .single()

      if (insertError) {
        console.error('Insert error:', insertError)
        toast.error(`Gagal kirim perintah: ${insertError.message}`)
        setIsRegistering(false)
        return
      }

      console.log('Command inserted, ID:', command.id)
      toast.info(`Perintah dikirim ke mesin. Silakan scan jari ${fingerNumber} di mesin.`)

      // 2. Poll status (max 120 detik)
      const startTime = Date.now()
      const timeout = 120000
      const pollInterval = 1000

      const pollStatus = async (): Promise<boolean> => {
        while (Date.now() - startTime < timeout) {
          await new Promise(resolve => setTimeout(resolve, pollInterval))

          const { data: status } = await supabase
            .from('device_commands')
            .select('status, error_message')
            .eq('id', command.id)
            .single()

          console.log('Status:', status?.status)

          if (status?.status === 'EXECUTED') {
            return true
          }

          if (status?.status === 'FAILED') {
            toast.error(status.error_message || 'Registrasi gagal')
            return false
          }
        }

        toast.error('Timeout: Mesin tidak merespon')
        return false
      }

      const success = await pollStatus()

      if (success) {
        // 3. Save to biometric_data
        const { data: existing } = await supabase
          .from('biometric_data')
          .select('id')
          .eq('organization_member_id', member.id)
          .eq('finger_number', fingerNumber)
          .eq('biometric_type', 'fingerprint')
          .maybeSingle()

        if (existing) {
          await supabase
            .from('biometric_data')
            .update({ is_active: true, updated_at: new Date().toISOString() })
            .eq('id', existing.id)
        } else {
          await supabase
            .from('biometric_data')
            .insert({
              organization_member_id: member.id,
              biometric_type: 'fingerprint',
              finger_number: fingerNumber,
              is_active: true
            })
        }

        // 4. Update UI
        setMembers(prev => prev.map(m =>
          m.id === member.id
            ? { ...m, [`finger${fingerNumber}_registered`]: true }
            : m
        ))

        toast.success('Registrasi berhasil!')
      }
    } catch (error: any) {
      console.error('Registration error:', error)
      toast.error(error.message || 'Terjadi kesalahan')
    } finally {
      setIsRegistering(false)
      setRegisteringMember(null)
    }
  }

  const registeredCount = members.filter(m => m.finger1_registered && m.finger2_registered).length

  return (
    <div className="flex flex-1 flex-col gap-6 p-4 md:p-6 w-full">
      <div className="w-full space-y-6 min-w-0">
        {/* Header */}
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
          <div className="space-y-2">
            <h1 className="text-3xl font-bold tracking-tight flex items-center gap-2">
              <Fingerprint className="w-8 h-8" />
              Fingerprint Registration (Simple)
            </h1>
            <p className="text-muted-foreground">
              Manage fingerprint registrations for attendance device
            </p>
          </div>
        </div>

        {/* Stats and Controls */}
        <div className="flex flex-col gap-4">
          {/* Stats */}
          <div className="flex items-center gap-3 px-4 py-3 bg-card rounded-lg shadow-sm border w-fit">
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

          {/* Device Selection + Search */}
          <div className="flex flex-col sm:flex-row gap-2 w-full">
            {/* Device Selector */}
            <div className="flex gap-2 items-center">
              <div className="flex items-center gap-2 px-3 py-2 bg-card rounded-lg border shadow-sm">
                <Monitor className="w-5 h-5 text-primary shrink-0" />
                <div className="flex flex-col">
                  <span className="text-xs text-muted-foreground">Mesin:</span>
                  {!mounted || loadingDevices ? (
                    <div className="flex items-center gap-2">
                      <Loader2 className="w-4 h-4 animate-spin" />
                      <span className="text-sm">Loading...</span>
                    </div>
                  ) : devices.length === 0 ? (
                    <span className="text-sm font-medium text-destructive">Tidak ada mesin</span>
                  ) : (
                    <Select
                      value={selectedDevice}
                      onValueChange={setSelectedDevice}
                      disabled={!mounted || loadingDevices || devices.length === 0}
                    >
                      <SelectTrigger className="h-7 border-0 shadow-none p-0 font-mono font-semibold text-sm hover:bg-transparent focus:ring-0">
                        <SelectValue placeholder="Pilih..." />
                      </SelectTrigger>
                      <SelectContent className="w-[320px]">
                        {devices.length === 0 ? (
                          <div className="p-4 text-center text-muted-foreground">
                            <Monitor className="w-8 h-8 mx-auto mb-2 opacity-50" />
                            <p className="text-sm font-medium">Tidak ada mesin aktif</p>
                            <p className="text-xs mt-1">Hubungi administrator</p>
                          </div>
                        ) : (
                          devices.map((device, index) => {
                            // Safety: Fallback if device_code is somehow empty
                            const deviceKey = device.device_code || `device-${index}`
                            const deviceValue = device.device_code || ''
                            
                            return (
                              <SelectItem 
                                key={deviceKey}
                                value={deviceValue}
                                className="cursor-pointer"
                                disabled={!device.device_code}
                              >
                                <div className="flex items-start gap-3 py-1">
                                  <div className="p-2 rounded-md bg-primary/10 mt-0.5 shrink-0">
                                    <Monitor className="w-4 h-4 text-primary" />
                                  </div>
                                  <div className="flex flex-col gap-0.5 flex-1 min-w-0">
                                    <span className="font-semibold text-sm font-mono">
                                      {device.device_code || '(No Code)'}
                                    </span>
                                    <span className="text-xs text-muted-foreground truncate">
                                      {device.device_name || '(No Name)'}
                                    </span>
                                    {device.location && (
                                      <span className="text-xs text-muted-foreground flex items-center gap-1">
                                        📍 {device.location}
                                      </span>
                                    )}
                                  </div>
                                </div>
                              </SelectItem>
                            )
                          })
                        )}
                      </SelectContent>
                    </Select>
                  )}
                </div>
              </div>
            </div>

            {/* Refresh + Search */}
            <div className="flex gap-2 flex-1">
              <Button
                variant="outline"
                size="icon"
                onClick={() => {
                  fetchDevices()
                  fetchMembers()
                }}
                disabled={isLoading || loadingDevices}
              >
                <RefreshCw className={cn("w-4 h-4", (isLoading || loadingDevices) && "animate-spin")} />
              </Button>
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <Input
                  placeholder="Cari nama atau phone..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="pl-10"
                />
              </div>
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
                      {member.email && (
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
                        <Button
                          variant={member.finger1_registered ? "default" : "outline"}
                          size="sm"
                          onClick={() => handleFingerClick(member, 1)}
                          disabled={isRegistering}
                          className={cn(
                            "gap-2 transition-all",
                            member.finger1_registered && "bg-green-600 hover:bg-green-700 text-white"
                          )}
                        >
                          {member.finger1_registered ? (
                            <>
                              <Check className="w-4 h-4" />
                              Terdaftar
                            </>
                          ) : (
                            <>
                              <Fingerprint className="w-4 h-4" />
                              Finger 1
                            </>
                          )}
                        </Button>
                      </div>
                    </TableCell>
                    <TableCell className="text-center">
                      <div className="flex justify-center">
                        <Button
                          variant={member.finger2_registered ? "default" : "outline"}
                          size="sm"
                          onClick={() => handleFingerClick(member, 2)}
                          disabled={isRegistering}
                          className={cn(
                            "gap-2 transition-all",
                            member.finger2_registered && "bg-green-600 hover:bg-green-700 text-white"
                          )}
                        >
                          {member.finger2_registered ? (
                            <>
                              <Check className="w-4 h-4" />
                              Terdaftar
                            </>
                          ) : (
                            <>
                              <Fingerprint className="w-4 h-4" />
                              Finger 2
                            </>
                          )}
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))
              )}
            </TableBody>
          </Table>
        </div>

        {/* Dialog: Konfirmasi Re-Register */}
        <AlertDialog open={showConfirmDialog} onOpenChange={setShowConfirmDialog}>
          <AlertDialogContent>
            <AlertDialogHeader>
              <AlertDialogTitle>Konfirmasi Re-Register Sidik Jari</AlertDialogTitle>
              <AlertDialogDescription>
                Sidik jari {registeringMember?.fingerNumber} untuk {registeringMember?.member.full_name} sudah terdaftar.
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
      </div>
    </div>
  )
}
