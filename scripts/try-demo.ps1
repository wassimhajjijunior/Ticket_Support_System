# Walks through the live demo API and prints what each role sees.
# Needs PowerShell 7 (pwsh) and the API running with the demo profile on a fresh database.
# Usage: pwsh scripts/try-demo.ps1 [-api http://localhost:8080]
param([string]$api = "http://localhost:8080")

function Get-DemoToken([string]$Role) {
  (Invoke-RestMethod -Method Post "$api/auth/demo" -ContentType "application/json" -Body (@{ role = $Role } | ConvertTo-Json)).token
}

function Invoke-Relay {
  param([string]$Method, [string]$Path, [string]$Token, $Body)
  $request = @{ Method = $Method; Uri = "$api$Path"; SkipHttpErrorCheck = $true; StatusCodeVariable = 'status' }
  if ($Token) { $request.Headers = @{ Authorization = "Bearer $Token" } }
  if ($null -ne $Body) { $request.ContentType = 'application/json'; $request.Body = ($Body | ConvertTo-Json) }
  $response = Invoke-RestMethod @request
  [pscustomobject]@{ Status = $status; Body = $response }
}

$suffix = Get-Random -Maximum 99999

"== 1 Agent queue: expect one AT_RISK and one BREACHED ticket still in progress"
$agent = Get-DemoToken AGENT
(Invoke-Relay GET /ticket/myQueue $agent).Body | Format-Table id, priority, status, slaState, title | Out-String -Width 160

"== 2 Search: open work, most severe first (URGENT > HIGH > MEDIUM > LOW, not alphabetical)"
(Invoke-Relay GET "/ticket/search?status=OPEN,EXECUTED&sort=priority,desc" $agent).Body.content | Format-Table id, priority, status, title | Out-String -Width 160
"unassigned (expect 2): " + (Invoke-Relay GET "/ticket/search?assignee=none" $agent).Body.totalElements
"q=reset (expect the password-reset ticket): " + (Invoke-Relay GET "/ticket/search?q=reset" $agent).Body.content.title
"size=500 (expect 400): " + (Invoke-Relay GET "/ticket/search?size=500" $agent).Status

"== 3 Customer: own tickets only, no internal notes, can rate a resolved ticket"
$customer = Get-DemoToken USER
$mine = (Invoke-Relay GET /ticket/myTickets $customer).Body
$mine | Format-Table id, status, rating, title | Out-String -Width 160
"all tickets as customer (expect 403): " + (Invoke-Relay GET /ticket/allTickets $customer).Status
$chat = ($mine | Where-Object title -eq 'Offline mode loses drafts').id
"comments the customer sees (expect 3): " + (Invoke-Relay GET "/ticket/$chat/comments" $customer).Body.Count
"comments the agent sees (expect 4, one internal note): " + (Invoke-Relay GET "/ticket/$chat/comments" $agent).Body.Count
$toRate = ($mine | Where-Object title -eq 'Send invoices to a different email').id
"rate it (expect 201 on a fresh reset, 409 if already rated): " + (Invoke-Relay POST "/ticket/$toRate/feedback" $customer @{ rating = 5; comment = 'Quick fix, thanks' }).Status

"== 4 Guardrail: the shared demo admin cannot create accounts (expect 403 + message)"
$admin = Get-DemoToken ADMIN
$r = Invoke-Relay POST /user/admin/createUser $admin @{ username = "intruder$suffix"; email = "intruder$suffix@example.com"; password = 'Password123!'; role = 'ADMIN' }
"$($r.Status) $($r.Body.message)"

"== 5 Own workspace: a new company sees nothing of the demo (expect 0 tickets, then 404)"
$owner = "owner$suffix"
$own = (Invoke-Relay POST /auth/signup-workspace $null @{ companyName = "Test Co $suffix"; username = $owner; email = "$owner@example.com"; password = 'Password123!' }).Body.token
"tickets in my new workspace: " + (Invoke-Relay GET /ticket/allTickets $own).Body.Count
"demo ticket seen from my workspace: " + (Invoke-Relay GET "/ticket/TicketDetails/$chat" $own).Status
(Invoke-Relay GET /org/current $own).Body | Format-List | Out-String

"== 6 Rate limit: 5 wrong passwords then locked (expect 401 x5, then 429)"
(1..6 | ForEach-Object { (Invoke-Relay POST /auth/login $null @{ username = $owner; password = 'wrong-password' }).Status }) -join ' '

"== 7 Ticket 1 as the API returns it: real text (psql shows a number instead, the @Lob bug)"
(Invoke-Relay GET "/ticket/TicketDetails/1" $agent).Body.description
