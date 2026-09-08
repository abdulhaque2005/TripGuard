
$folder = "C:\Users\Abdul haque\OneDrive\Desktop\React_native\TripGuard\assets\images\suggestions"

$files = @(
    "real_pondicherry_1788085415212.png",
    "real_udaipur_1788085400688.png",
    "real_goa_1788085370249.png",
    "real_coorg_1788085385637.png",
    "real_manali_1788085230921.png",
    "real_munnar_1788085427472.png"
)

foreach ($file in $files) {
    $oldPath = Join-Path $folder $file
    $newName = $file -replace "\.png$", ".jpg"
    $newPath = Join-Path $folder $newName

    if (Test-Path $oldPath) {
        Rename-Item -Path $oldPath -NewName $newName -Force
        Write-Host "Renamed: $file  =>  $newName"
    } else {
        Write-Host "NOT FOUND: $file"
    }
}

Write-Host "`nDone! All images renamed to .jpg"
