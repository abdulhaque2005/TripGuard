
$folder = "C:\Users\Abdul haque\OneDrive\Desktop\React_native\TripGuard\assets\images\suggestions"

$files = @(
    "real_pondicherry_1788085415212.png",
    "real_udaipur_1788085400688.png",
    "real_goa_1788085370249.png",
    "real_coorg_1788085385637.png",
    "real_manali_1788085230921.png",
    "real_munnar_1788085427472.png"
)

# PNG magic bytes: 89 50 4E 47
# JPEG magic bytes: FF D8 FF
# WebP magic bytes: 52 49 46 46

foreach ($file in $files) {
    $path = Join-Path $folder $file
    $bytes = [System.IO.File]::ReadAllBytes($path)
    $h0 = $bytes[0].ToString("X2")
    $h1 = $bytes[1].ToString("X2")
    $h2 = $bytes[2].ToString("X2")
    $h3 = $bytes[3].ToString("X2")
    $header = "$h0 $h1 $h2 $h3"

    if ($h0 -eq "89" -and $h1 -eq "50" -and $h2 -eq "4E" -and $h3 -eq "47") {
        Write-Host "OK  (Valid PNG)  : $file => $header"
    } elseif ($h0 -eq "FF" -and $h1 -eq "D8") {
        Write-Host "BAD (JPEG as PNG): $file => $header"
    } elseif ($h0 -eq "52" -and $h1 -eq "49" -and $h2 -eq "46" -and $h3 -eq "46") {
        Write-Host "BAD (WebP as PNG): $file => $header"
    } else {
        Write-Host "BAD (Unknown fmt): $file => $header"
    }
}
