foreach ($id in @('np-3112335','fp-235017')) {
  try { $r=Invoke-WebRequest -Uri ("http://localhost:3002/jogador/"+$id) -UseBasicParsing -TimeoutSec 60; Write-Output "$id STATUS=$($r.StatusCode) LEN=$($r.Content.Length)" }
  catch { Write-Output "$id ERR $($_.Exception.Message)" }
}
