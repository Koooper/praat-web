# Run locally from Windows PowerShell. Opening the panel only reads device settings.
[CmdletBinding()]
param([switch]$Check)
Set-StrictMode -Version Latest
$ErrorActionPreference = 'Stop'
Add-Type -AssemblyName System.Windows.Forms
Add-Type -AssemblyName System.Drawing
$helper = Join-Path $PSScriptRoot 'MicrophoneGain.ps1'
$form = New-Object System.Windows.Forms.Form
$form.Text = 'Praat Web - Microphone gain'
$form.ClientSize = New-Object Drawing.Size(540,315)
$form.Font = New-Object Drawing.Font('Segoe UI',10)
$form.FormBorderStyle = 'FixedDialog'
$form.MaximizeBox = $false
$form.StartPosition = 'CenterScreen'

function Add-GainControl($Type,$Caption,$X,$Y,$Width,$Height) {
    $control = New-Object "System.Windows.Forms.$Type"
    $control.SetBounds($X,$Y,$Width,$Height)
    $control.Text = $Caption
    $form.Controls.Add($control)
    return $control
}
$title = Add-GainControl Label 'Windows recording device' 16 12 500 24
$devices = Add-GainControl ComboBox '' 16 40 396 32
$devices.DropDownStyle = 'DropDownList'
$devices.DropDownWidth = 620
$refresh = Add-GainControl Button 'Refresh' 420 38 104 32
$info = Add-GainControl Label '' 16 78 508 68
$label = Add-GainControl Label 'New level (dB)' 16 152 135 28
$level = Add-GainControl NumericUpDown '' 156 149 130 30
$level.DecimalPlaces = 4
$apply = Add-GainControl Button 'Apply gain' 320 147 204 34
$status = Add-GainControl Label '' 16 192 508 62
$note = Add-GainControl Label 'Changes affect other apps. Note the original level before applying. Check peaks in the recorder after adjusting gain.' 16 258 508 52
$endpoints = New-Object System.Collections.ArrayList

function Show-GainDevice {
    $apply.Enabled = $level.Enabled = $false
    $info.Text = ''
    $status.Text = 'No active recording devices found.'
    if ($devices.SelectedIndex -lt 0) { return }
    $item = $endpoints[$devices.SelectedIndex]
    $info.Text = "Current level $($item.CurrentDecibels) dB    Range $($item.MinimumDecibels) to $($item.MaximumDecibels) dB" +
        [Environment]::NewLine + $item.DeviceId
    if (-not $item.HardwareVolume) {
        $status.Text = 'This device does not report hardware volume support. Check your audio interface or Windows input settings.'
        return
    }
    $level.Minimum = $item.MinimumDecibels
    $level.Maximum = $item.MaximumDecibels
    $level.Increment = if ($item.StepDecibels -gt 0) { $item.StepDecibels } else { 0.1 }
    $level.Value = [Math]::Max($level.Minimum,[Math]::Min($level.Maximum,[decimal]$item.CurrentDecibels))
    $status.Text = "Hardware volume available. Device step $($item.StepDecibels) dB."
    $apply.Enabled = $level.Enabled = $true
}

function Update-GainDevices {
    $devices.Items.Clear()
    $endpoints.Clear()
    Show-GainDevice
    try {
        foreach ($item in (& $helper)) {
            [void]$endpoints.Add($item)
            $name = if ($item.FriendlyName) { $item.FriendlyName } else { $item.DeviceId }
            [void]$devices.Items.Add($name)
        }
        if ($devices.Items.Count) {
            $status.Text = 'Choose the microphone used by your recorder.'
        }
    } catch {
        if ($Check) { throw }
        $status.Text = $_.Exception.Message
    }
}
$devices.Add_SelectedIndexChanged({ Show-GainDevice })
$refresh.Add_Click({ Update-GainDevices })
function Set-GainDeviceLevel {
    if ($Check -or $devices.SelectedIndex -lt 0 -or -not $apply.Enabled) { return }
    $index = $devices.SelectedIndex
    try {
        $result = & $helper -DeviceId $endpoints[$index].DeviceId -Decibels $level.Value
        if (-not $result) { return }
        $endpoints[$index] = $result
        Show-GainDevice
        $status.Text = "Windows reports $($result.CurrentDecibels) dB after adjustment."
    } catch { $status.Text = $_.Exception.Message }
}
$apply.Add_Click({ Set-GainDeviceLevel })
try {
    Update-GainDevices
    if ($Check) {
        if (-not $devices.Items.Count) { $status.Text }
        for ($i=0; $i -lt $devices.Items.Count; $i++) {
            $devices.SelectedIndex = $i
            if ($apply.Enabled -ne $endpoints[$i].HardwareVolume) { throw 'Gain controls do not match hardware support.' }
            $status.Text
        }
    } else { [void]$form.ShowDialog() }
} finally { $form.Dispose() }
