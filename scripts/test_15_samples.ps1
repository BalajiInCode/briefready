param(
  [int]$StartIdx = 1,
  [int]$EndIdx = 15,
  [string]$BaseUrl = "http://localhost:3000"
)

$ErrorActionPreference = "Stop"

$samples = @(
  @{ n = 1;  type = "software"; text = "Hi, I need a website for my small clothing business. It should have Home, About, Products, and Contact pages. I have product photos and descriptions ready. Please add a WhatsApp button so customers can contact me. I want it completed within 3 weeks, and my budget is around Rs 10,000." },
  @{ n = 2;  type = "software"; text = "We run a local dental clinic and want a website where patients can see our treatments and book appointments. Need it soon. We don't have any text written yet, only a few clinic photos." },
  @{ n = 3;  type = "software"; text = "Bhai ek simple e-commerce website chahiye mere handmade candles ke liye. Payment UPI aur card se hona chahiye. Delivery tracking bhi ho toh accha hai, jaldi bana do." },
  @{ n = 4;  type = "software"; text = "I need an online portfolio website for my photography work. I want it to be clean, creative and easy to use. It should work properly on mobile also. I have some pictures but I am not sure how many sections are needed." },
  @{ n = 5;  type = "software"; text = "Make a modern website for my business ASAP." },
  @{ n = 6;  type = "software"; text = "Hi, I want a simple food delivery mobile app for Android. Users should be able to browse restaurants, view menus, add food to a cart, and place orders. I need a basic admin panel to manage orders. My budget is Rs 50,000, and I want the first version ready in 2 months." },
  @{ n = 7;  type = "software"; text = "Mere gym ke liye ek mobile app banana hai jisme members apna attendance aur workout plan dekh sakein. Trainer bhi updates daal sake. Budget flexible hai par kaam fast chahiye." },
  @{ n = 8;  type = "software"; text = "Need an app like Uber for local auto booking in my city. Keep it user-friendly." },
  @{ n = 9;  type = "creative"; text = "Hello, we are starting a new cafe and need a logo and promotional poster. The design should be stylish and eye-catching. We want to use them for Instagram and printing." },
  @{ n = 10; type = "creative"; text = "Ek attractive poster aur Instagram post design chahiye coaching classes ke admission ke liye. Jaldi chahiye." },
  @{ n = 11; type = "creative"; text = "Hi, I have recorded some videos from our recent product launch. I need them edited into a promotional video for social media. Make it engaging and professional. I would like to post it next week." },
  @{ n = 12; type = "creative"; text = "Need reels editing for my Instagram page. Daily content dalna hai, thoda trendy style chahiye." },
  @{ n = 13; type = "software"; text = "Our college is organizing a technical fest, and we need a website for event registration. Students should be able to view event details, register using their name, email, and college, and receive a confirmation message. We need an admin dashboard to view registrations. The website should be ready before the fest next month." },
  @{ n = 14; type = "software"; text = "We want a simple portal for our college club to share notices and event photos. Should be easy for coordinators to update." },
  @{ n = 15; type = "software"; text = "College fest ke liye ek website aur registration form chahiye. Students ko smooth experience milna chahiye." }
)

function Norm([string]$s) {
  if (-not $s) { return "" }
  $s = $s.ToLowerInvariant()
  $s = $s -replace "[\u2018\u2019]", "'" -replace "[\u201C\u201D]", '"' -replace "\s+", " "
  return $s.Trim()
}

$failures = @()

foreach ($s in $samples | Where-Object { $_.n -ge $StartIdx -and $_.n -le $EndIdx }) {
  $nReq = Norm $s.text
  try {
    $res = Invoke-RestMethod -Method Post -Uri "$BaseUrl/api/analyze" -ContentType "application/json; charset=utf-8" `
      -Body ([System.Text.Encoding]::UTF8.GetBytes((@{ request = $s.text } | ConvertTo-Json)))
  } catch {
    $code = [int]$_.Exception.Response.StatusCode
    $failures += "Sample $($s.n): HTTP $code"
    Write-Host ("Sample {0}: FAIL HTTP {1}" -f $s.n, $code)
    continue
  }

  $sampleFails = @()
  if (-not $res.items -or $res.items.Count -eq 0) { $sampleFails += "empty items" }
  if (-not $res.questions -or $res.questions.Count -eq 0) { $sampleFails += "empty questions" }
  if (-not $res.brief -or -not $res.brief.summary) { $sampleFails += "missing summary" }

  foreach ($it in $res.items) {
    if ($it.label -ne "missing") {
      $nq = Norm $it.quote
      if (-not $nq -or -not $nReq.Contains($nq)) {
        $sampleFails += "unverified quote on $($it.id) ($($it.label)): '$($it.quote)'"
      }
    } elseif ($it.quote) {
      $sampleFails += "missing item $($it.id) has non-empty quote"
    }
    if ($it.label -eq "confirmed" -and $res.vagueTerms) {
      foreach ($vt in $res.vagueTerms) {
        if ($vt.term -and (Norm $it.quote) -match ("(?i)\b" + [regex]::Escape((Norm $vt.term)) + "\b")) {
          $sampleFails += "confirmed item $($it.id) quote contains vague term '$($vt.term)'"
        }
      }
    }
    if ($s.type -eq "creative" -and ($it.category -eq "pages" -or $it.category -eq "feature" -or $it.category -eq "features")) {
      $sampleFails += "creative sample has software item category '$($it.category)'"
    }
  }

  if ($s.n -eq 9) {
    $fmt = $res.items | Where-Object { $_.category -eq "formats" }
    if (-not ($fmt | Where-Object { $_.label -eq "missing" -and $_.text -eq "Final sizes and file formats" })) {
      $sampleFails += "missing 'Final sizes and file formats' item"
    }
    if (-not ($res.items | Where-Object { $_.label -eq "confirmed" -and $_.text -eq "Used on Instagram and in print" -and $_.quote })) {
      $sampleFails += "missing confirmed 'Used on Instagram and in print' item"
    }
    if (-not ($res.questions | Where-Object { $_.priority -eq "important" -and $_.question -eq "What print size and what Instagram post or story size do you need, and which file formats (PNG, PDF, etc.)?" })) {
      $sampleFails += "missing important Instagram/print size question"
    }
  }

  $confCount = @($res.items | Where-Object { $_.label -eq "confirmed" }).Count
  $uncCount  = @($res.items | Where-Object { $_.label -eq "unclear" }).Count
  $misCount  = @($res.items | Where-Object { $_.label -eq "missing" }).Count

  if ($sampleFails.Count -eq 0) {
    Write-Host ("Sample {0,2} ({1}): PASS [C:{2} U:{3} M:{4} Q:{5} V:{6}]" -f $s.n, $s.type, $confCount, $uncCount, $misCount, $res.questions.Count, $res.vagueTerms.Count)
  } else {
    Write-Host ("Sample {0,2} ({1}): FAIL -> {2}" -f $s.n, $s.type, ($sampleFails -join "; "))
    $failures += "Sample $($s.n): $($sampleFails -join '; ')"
  }
}

if ($failures.Count -gt 0) {
  exit 1
}
