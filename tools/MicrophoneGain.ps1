[CmdletBinding(SupportsShouldProcess=$true, PositionalBinding=$false)]
param([string]$DeviceId, [double]$Decibels)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
$hasId = $PSBoundParameters.ContainsKey('DeviceId')
$hasDb = $PSBoundParameters.ContainsKey('Decibels')
if ($hasId -ne $hasDb) { throw 'Supply both -DeviceId and -Decibels, or neither to list endpoints.' }
if ($hasId -and [string]::IsNullOrWhiteSpace($DeviceId)) { throw 'DeviceId must not be empty.' }
if ($hasDb -and ([double]::IsNaN($Decibels) -or [double]::IsInfinity($Decibels))) { throw 'Decibels must be finite.' }
if (-not ('MicrophoneGain.Audio' -as [type])) {
Add-Type -TypeDefinition @'
using System;
using System.Collections.Generic;
using System.Runtime.InteropServices;
namespace MicrophoneGain {
 [ComImport, Guid("BCDE0395-E52F-467C-8E3D-C4579291692E")] class Enumerator {}
 [ComImport, Guid("A95664D2-9614-4F35-A746-DE8DB63617E6"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IEnum {
  void EnumAudioEndpoints(int flow, int state, out ICollection collection);
  void GetDefaultAudioEndpoint(int flow, int role, out IDevice device);
  void GetDevice([MarshalAs(UnmanagedType.LPWStr)] string id, out IDevice device);
  void RegisterEndpointNotificationCallback(IntPtr callback); void UnregisterEndpointNotificationCallback(IntPtr callback);
 }
 [ComImport, Guid("0BD7A1BE-7A1A-44DB-8397-CC5392387B5E"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface ICollection { void GetCount(out uint count); void Item(uint index, out IDevice device); }
 [ComImport, Guid("D666063F-1587-4E43-81F1-B948E807363F"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IDevice {
  void Activate(ref Guid iid, int context, IntPtr parameters, [MarshalAs(UnmanagedType.IUnknown)] out object instance);
  void OpenPropertyStore(int access, out IPropertyStore store); void GetId([MarshalAs(UnmanagedType.LPWStr)] out string id); void GetState(out int state);
 }
 [StructLayout(LayoutKind.Sequential, Pack=4)] struct Key { public Guid format; public uint id; }
 [StructLayout(LayoutKind.Explicit, Size=24)] struct Variant { [FieldOffset(0)] public ushort type; [FieldOffset(8)] public IntPtr pointer; }
 [ComImport, Guid("886D8EEB-8CF2-4446-8D02-CDBA1DBDCF99"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IPropertyStore {
  void GetCount(out uint count); void GetAt(uint index, out Key key); void GetValue(ref Key key, out Variant value); void SetValue(ref Key key, ref Variant value); void Commit();
 }
 [ComImport, Guid("5CDF2C82-841E-4546-9722-0CF74078229A"), InterfaceType(ComInterfaceType.InterfaceIsIUnknown)] interface IVolume {
  void RegisterControlChangeNotify(IntPtr callback); void UnregisterControlChangeNotify(IntPtr callback); void GetChannelCount(out uint count);
  void SetMasterVolumeLevel(float level, ref Guid context); void SetMasterVolumeLevelScalar(float level, ref Guid context); void GetMasterVolumeLevel(out float level); void GetMasterVolumeLevelScalar(out float level);
  void SetChannelVolumeLevel(uint channel, float level, ref Guid context); void SetChannelVolumeLevelScalar(uint channel, float level, ref Guid context); void GetChannelVolumeLevel(uint channel, out float level); void GetChannelVolumeLevelScalar(uint channel, out float level);
  void SetMute(bool mute, ref Guid context); void GetMute(out bool mute); void GetVolumeStepInfo(out uint step, out uint count); void VolumeStepUp(ref Guid context); void VolumeStepDown(ref Guid context); void QueryHardwareSupport(out uint mask); void GetVolumeRange(out float min, out float max, out float step);
 }
 public class Endpoint { public string FriendlyName {get;set;} public string DeviceId {get;set;} public float CurrentDecibels {get;set;} public float MinimumDecibels {get;set;} public float MaximumDecibels {get;set;} public float StepDecibels {get;set;} public bool HardwareVolume {get;set;} }
 public static class Audio {
  [DllImport("ole32.dll")] static extern int PropVariantClear(ref Variant value);
  static void Release(object o) { if (o != null && Marshal.IsComObject(o)) Marshal.ReleaseComObject(o); }
  static IVolume Volume(IDevice d) { Guid g=typeof(IVolume).GUID; object o; d.Activate(ref g,23,IntPtr.Zero,out o); return (IVolume)o; }
  static Endpoint Describe(IDevice d, IVolume v) {
   string id, name=null; d.GetId(out id); IPropertyStore p=null;
   try { d.OpenPropertyStore(0,out p); Key k=new Key {format=new Guid("A45C254E-DF1C-4EFD-8020-67D146A850E0"),id=14}; Variant x; p.GetValue(ref k,out x); try {if(x.type==31) name=Marshal.PtrToStringUni(x.pointer);} finally {PropVariantClear(ref x);} } finally {Release(p);}
   float current,min,max,step; uint flags; v.GetMasterVolumeLevel(out current); v.GetVolumeRange(out min,out max,out step); v.QueryHardwareSupport(out flags);
   return new Endpoint {FriendlyName=name,DeviceId=id,CurrentDecibels=current,MinimumDecibels=min,MaximumDecibels=max,StepDecibels=step,HardwareVolume=(flags & 1)!=0};
  }
  public static Endpoint[] List() { return Process(null,0,false); }
  public static Endpoint Set(string id,double db) { return Process(id,db,true)[0]; }
  static Endpoint[] Process(string id, double db, bool set) {
   IEnum e = null;
   ICollection c = null;
   List<Endpoint> result = new List<Endpoint>();
   try {
    e = (IEnum)new Enumerator();
    e.EnumAudioEndpoints(1, 1, out c); // active capture devices
    uint count;
    c.GetCount(out count);
    for (uint i = 0; i < count; i++) {
     IDevice d = null;
     IVolume v = null;
     try {
      c.Item(i, out d);
      string candidate;
      d.GetId(out candidate);
      if (set && !String.Equals(id, candidate, StringComparison.OrdinalIgnoreCase)) continue;
      v = Volume(d);
      Endpoint info = Describe(d, v);
      if (set) {
       if (!info.HardwareVolume) throw new InvalidOperationException("The endpoint does not report hardware volume support.");
       if (Double.IsNaN(db) || Double.IsInfinity(db) || db < info.MinimumDecibels || db > info.MaximumDecibels)
        throw new ArgumentOutOfRangeException("db");
       Guid context = Guid.Empty;
       v.SetMasterVolumeLevel((float)db, ref context);
       info = Describe(d, v);
      }
      result.Add(info);
     } finally { Release(v); Release(d); }
    }
    if (set && result.Count == 0) throw new ArgumentException("No active capture endpoint matches DeviceId.");
    return result.ToArray();
   } finally { Release(c); Release(e); }
  }
 }
}
'@
}
if (-not $hasId) { [MicrophoneGain.Audio]::List() }
else {
 $endpoint = @([MicrophoneGain.Audio]::List() | Where-Object { $_.DeviceId -eq $DeviceId })
 if ($endpoint.Count -ne 1) { throw 'No active capture endpoint matches DeviceId.' }
 if (-not $endpoint[0].HardwareVolume) { throw 'The endpoint does not report hardware volume support.' }
 if ($Decibels -lt $endpoint[0].MinimumDecibels -or $Decibels -gt $endpoint[0].MaximumDecibels) { throw 'Decibels is outside the supported range.' }
 if ($PSCmdlet.ShouldProcess($DeviceId, "Set capture endpoint gain to $Decibels dB")) { [MicrophoneGain.Audio]::Set($DeviceId,$Decibels) }
}


