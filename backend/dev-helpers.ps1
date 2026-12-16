function Post-Auth($path, $obj, $token) {
  $f = Join-Path $env:TEMP "body.json"
  ($obj | ConvertTo-Json -Depth 5) | Set-Content -Path $f -Encoding ascii
  curl.exe -s -X POST -H "Content-Type: application/json" -H "Authorization: Bearer $token" --data-binary "@$f" "http://127.0.0.1:5000$path"
  Write-Host ""
}
