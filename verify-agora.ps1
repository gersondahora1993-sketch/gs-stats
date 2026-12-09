$base = "http://localhost:3002"
try {
  $r = Invoke-WebRequest -Uri "$base/api/fixtures?sport=basketball" -UseBasicParsing -TimeoutSec 15
  $j = $r.Content | ConvertFrom-Json
  Write-Output ("API_HOJE total=" + $j.total)
  foreach ($f in $j.fixtures) { Write-Output ("  " + $f.id + " | " + $f.homeId + " x " + $f.awayId + " | " + $f.status) }
} catch { Write-Output ("ERRO_API: " + $_.Exception.Message) }
try {
  $p = Invoke-WebRequest -Uri "$base/nba" -UseBasicParsing -TimeoutSec 20
  $c = $p.Content
  Write-Output ("NBA_PAGE vazio-honesto=" + ($c -match "Nenhum jogo da NBA hoje"))
  $m = [regex]::Matches($c, "nba-[a-z]{2,4}")
  $ids = ($m | ForEach-Object { $_.Value } | Select-Object -Unique | Select-Object -First 20) -join ","
  Write-Output ("NBA_PAGE ids=" + $ids)
} catch { Write-Output ("ERRO_PAGE: " + $_.Exception.Message) }
