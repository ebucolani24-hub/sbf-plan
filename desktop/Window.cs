using System;
using System.Diagnostics;
using System.Drawing;
using System.IO;
using System.Net;
using System.Runtime.InteropServices;
using System.Text.RegularExpressions;
using System.Windows.Forms;
using Microsoft.Web.WebView2.Core;
using Microsoft.Web.WebView2.WinForms;

internal sealed partial class Window : Form {
    const string Title = "EBYU Ders Programı ve Sınav Tarih";
    readonly Process planner;
    readonly string folder, url, localOrigin, executable;
    readonly bool isolated;
    readonly Version version;
    readonly WebView2 view = new WebView2();
    readonly Timer monitor = new Timer { Interval = 400 };

    [DllImport("user32.dll")] static extern bool SetProcessDPIAware();
    [DllImport("shell32.dll", CharSet=CharSet.Unicode)]
    static extern int SetCurrentProcessExplicitAppUserModelID(string value);

    [STAThread]
    static void Main(string[] args) {
        SetProcessDPIAware();
        SetCurrentProcessExplicitAppUserModelID("EBYU.SBF.Plan");
        ServicePointManager.SecurityProtocol = SecurityProtocolType.Tls12;
        Application.EnableVisualStyles();
        Application.SetCompatibleTextRenderingDefault(false);
        try {
            using (Window window = new Window(args)) Application.Run(window);
        } catch (Exception ex) {
            MessageBox.Show(ex.Message, Title, MessageBoxButtons.OK, MessageBoxIcon.Error);
        }
    }
    public Window(string[] args) {
        if (args.Length < 3) throw new InvalidOperationException("Uygulamayı ana program dosyasından açın.");
        folder = Path.GetFullPath(args[0]);
        planner = Process.GetProcessById(int.Parse(args[1]));
        executable = planner.MainModule.FileName;
        isolated = args.Length > 3;
        version = new Version(args[2]);
        url = File.ReadAllText(Path.Combine(folder,"adres.txt"));
        if(!Regex.IsMatch(url,@"\Ahttp://127\.0\.0\.1:\d{1,5}/#[0-9a-f]{64}\z"))
            throw new InvalidDataException("Yerel oturum geçersiz.");
        localOrigin = new Uri(url).GetLeftPart(UriPartial.Authority);
        Text = Title;
        Icon = Icon.ExtractAssociatedIcon(Application.ExecutablePath);
        StartPosition = FormStartPosition.CenterScreen;
        Rectangle screen = Screen.PrimaryScreen.WorkingArea;
        Size = new Size(Math.Min(screen.Width,1380),Math.Min(screen.Height,900));
        MinimumSize = new Size(Math.Min(screen.Width,860),Math.Min(screen.Height,580));
        if(screen.Width <= 1380 || screen.Height <= 850) WindowState = FormWindowState.Maximized;
        BackColor = Color.FromArgb(246,248,249);
        view.Dock = DockStyle.Fill;
        Controls.Add(view);
        monitor.Tick += delegate {
            if(planner.HasExited && !installing) { Close(); return; }
            string signal = Path.Combine(folder,"one-getir");
            if(File.Exists(signal)) {
                try { File.Delete(signal); } catch(IOException) { return; }
                if(WindowState == FormWindowState.Minimized) WindowState=FormWindowState.Normal;
                Show(); Activate(); BringToFront();
            }
        };
        Shown += OnShown;
        FormClosing += delegate(object sender, FormClosingEventArgs e) {
            if(installing) e.Cancel = true;
        };
        FormClosed += delegate {monitor.Dispose(); planner.Dispose();};
    }
    bool Local(string address) {
        Uri parsed;
        return Uri.TryCreate(address,UriKind.Absolute,out parsed)
            && parsed.GetLeftPart(UriPartial.Authority)==localOrigin && parsed.AbsolutePath=="/";
    }
    async void OnShown(object sender, EventArgs args) {
        try {
            monitor.Start();
            CoreWebView2Environment env=await CoreWebView2Environment.CreateAsync(null, Path.Combine(folder,"Pencere"));
            await view.EnsureCoreWebView2Async(env);
            var core=view.CoreWebView2;
            core.Settings.AreDevToolsEnabled=false;
            core.Settings.AreDefaultContextMenusEnabled=false;
            core.Settings.IsStatusBarEnabled=false;
            core.Settings.AreHostObjectsAllowed=false;
            core.Settings.IsWebMessageEnabled=true;
            core.NavigationStarting += delegate(object source, CoreWebView2NavigationStartingEventArgs e) {
                if(!Local(e.Uri)) e.Cancel=true;
            };
            core.NewWindowRequested += delegate(object source, CoreWebView2NewWindowRequestedEventArgs e) {
                e.Handled=true;
            };
            core.WebMessageReceived += async delegate(object source, CoreWebView2WebMessageReceivedEventArgs e) {
                try {
                    if(!Local(e.Source) || !Local(core.Source))return;
                    await Command(e.TryGetWebMessageAsString());
                } catch(Exception) { Notify("error","İşlem tamamlanamadı. Bağlantıyı ve yazma izinlerini kontrol edin."); }
            };
            core.Navigate(url);
        } catch(Exception ex) {
            if(!IsDisposed) {
                MessageBox.Show(this,"Pencere açılamadı. Microsoft Edge WebView2 Runtime kurulumunu kontrol edin.\n"+ex.Message,Title);
                Close();
            }
        }
    }
}
