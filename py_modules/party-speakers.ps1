param([string]$StateFile)
$ErrorActionPreference='Stop'
Add-Type -AssemblyName PresentationFramework,System.Windows.Forms
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class SpeakerWindow {
 [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
 [DllImport("user32.dll")] public static extern bool SetWindowPos(IntPtr h,IntPtr after,int x,int y,int width,int height,uint flags);

 [DllImport("user32.dll")] public static extern int GetWindowLong(IntPtr h,int i);
 [DllImport("user32.dll")] public static extern int SetWindowLong(IntPtr h,int i,int v);
}
"@
$win=New-Object Windows.Window
$win.Title='Game Hub Party Speakers'
$win.WindowStyle='None'
$win.ResizeMode='NoResize'
$win.AllowsTransparency=$true
$win.Background='Transparent'
$win.ShowInTaskbar=$false
$win.ShowActivated=$false
$win.Topmost=$true
$win.Width=260
$win.SizeToContent='Height'
$win.WindowStartupLocation='Manual'
$area=[Windows.SystemParameters]::WorkArea
$win.Left=$area.Right-$win.Width-24
$win.Top=$area.Top+$area.Height*.15
$stack=New-Object Windows.Controls.StackPanel
$win.Content=$stack
$handle=(New-Object Windows.Interop.WindowInteropHelper($win)).EnsureHandle()
$style=[SpeakerWindow]::GetWindowLong($handle,-20)
[void][SpeakerWindow]::SetWindowLong($handle,-20,($style -bor 0x080000A0))
$portraits=@{}
$script:last=''
$script:lastScreen=''
function MoveToActiveScreen {
 $foreground=[SpeakerWindow]::GetForegroundWindow()
 if($foreground -eq [IntPtr]::Zero){return}
 $screen=[Windows.Forms.Screen]::FromHandle($foreground).WorkingArea
 $scale=[Windows.PresentationSource]::FromVisual($win).CompositionTarget.TransformToDevice.M11
 $x=$screen.Right-[int](($win.Width+24)*$scale)
 $y=$screen.Top+[int]($screen.Height*.15)
 $location="$x,$y"
 if($script:lastScreen -ne $location){
  [void][SpeakerWindow]::SetWindowPos($handle,[IntPtr]::Zero,$x,$y,0,0,0x15)
  $script:lastScreen=$location
 }
}
$timer=New-Object Windows.Threading.DispatcherTimer
$timer.Interval=[timespan]::FromMilliseconds(120)
$timer.Add_Tick({
 try {
  $file=Get-Item -LiteralPath $StateFile
  if(([datetime]::UtcNow-$file.LastWriteTimeUtc).TotalSeconds -gt 10){$timer.Stop();$win.Close();return}
  $raw=[IO.File]::ReadAllText($StateFile)
  if($raw -eq $script:last){if($win.IsVisible){MoveToActiveScreen};return}
  $people=ConvertFrom-Json -InputObject $raw
  $stack.Children.Clear()
  foreach($person in $people){
   $card=New-Object Windows.Controls.Border
   $card.HorizontalAlignment='Right';$card.CornerRadius=20;$card.Margin='0,3';$card.Padding='4,4,14,4';$card.Background='#EA151923'
   $line=New-Object Windows.Controls.StackPanel;$line.Orientation='Horizontal'
   $circle=New-Object Windows.Controls.Border
   $circle.Width=34;$circle.Height=34;$circle.CornerRadius=17;$circle.BorderBrush='White';$circle.BorderThickness=2;$circle.Background='#FF42495A'
   $text=New-Object Windows.Controls.TextBlock
   $text.Text=[string]$person.name;$text.Foreground='White';$text.FontSize=15;$text.MaxWidth=175;$text.TextTrimming='CharacterEllipsis';$text.VerticalAlignment='Center';$text.Margin='10,0,0,0'
   $initial=New-Object Windows.Controls.TextBlock
   $initial.Text=([string]$person.name).Substring(0,[Math]::Min(1,$text.Text.Length));$initial.Foreground='White';$initial.HorizontalAlignment='Center';$initial.VerticalAlignment='Center';$circle.Child=$initial
   if($person.avatar){
    try {
    $photo=New-Object Windows.Shapes.Ellipse
    $address=[string]$person.avatar
    if(!$portraits.ContainsKey($address)){
     if($portraits.Count -ge 128){$portraits.Clear()}
     $portraits[$address]=[Windows.Media.Imaging.BitmapImage]::new([uri]$address)
    }
    $photo.Fill=[Windows.Media.ImageBrush]::new($portraits[$address])
    $photo.Fill.Stretch='UniformToFill'
    $layers=New-Object Windows.Controls.Grid;$circle.Child=$null
    [void]$layers.Children.Add($initial);[void]$layers.Children.Add($photo);$circle.Child=$layers
    } catch { $circle.Child=$initial }
   }
   [void]$line.Children.Add($circle);[void]$line.Children.Add($text);$card.Child=$line;[void]$stack.Children.Add($card)
  }
  if($stack.Children.Count){$win.Show();MoveToActiveScreen}else{$win.Hide();$script:lastScreen=''}
  $script:last=$raw
 } catch [System.IO.IOException] {}
})
$timer.Start()
$win.Add_Closed({[Windows.Threading.Dispatcher]::CurrentDispatcher.InvokeShutdown()})
[Windows.Threading.Dispatcher]::Run()
