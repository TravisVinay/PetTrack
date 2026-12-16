# Speaks each line of a JSON list to its own WAV file with the built-in Windows voice.
# Usage: powershell -File demo/voice.ps1 -Lines lines.json
# lines.json: [{ "text": "...", "out": "C:\\...\\line-01.wav" }, ...]
param([Parameter(Mandatory = $true)][string]$Lines)

Add-Type -AssemblyName System.Speech
$voice = New-Object System.Speech.Synthesis.SpeechSynthesizer
try { $voice.SelectVoice('Microsoft Zira Desktop') } catch { }
$voice.Rate = 1

foreach ($line in (Get-Content -Raw -Encoding UTF8 $Lines | ConvertFrom-Json)) {
  $voice.SetOutputToWaveFile($line.out)
  $voice.Speak($line.text)
}
$voice.SetOutputToNull()
$voice.Dispose()
