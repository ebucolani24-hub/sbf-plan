using System;
using System.Diagnostics;
using System.IO;
using System.Net.Http;
using System.Threading.Tasks;
using System.Web.Script.Serialization;
using System.Windows.Forms;

internal sealed partial class Window {
    bool checking,installing;
    Release pending;

    void Notify(string status,string message,Release release=null) {
        if(IsDisposed || view.IsDisposed || view.CoreWebView2==null)return;
        string notes=release==null?"":(release.body??"");
        var data=new {status=status,message=message,tag=release==null?"":release.tag_name,
            notes=notes.Substring(0,Math.Min(4000,notes.Length))};
        view.CoreWebView2.PostWebMessageAsJson(new JavaScriptSerializer().Serialize(data));
    }
    async Task Command(string action) {
        if(installing)return;
        if(action=="release") {
            Process.Start(new ProcessStartInfo(Release.Page){UseShellExecute=true});
            return;
        }
        if(checking)return;
        if(action=="check"){
            checking=true;
            pending=null;
            Notify("busy","Son kararlı sürüm kontrol ediliyor…");
            try{
                Release r=await Release.Latest();
                if(r.Number()>version){
                    r.Package();
                    pending=r;
                    Notify("new","Güncelleme hazır.",r);
                }else Notify("ok","Daha yeni kararlı sürüm yok.",r);
            }catch(InvalidDataException e){Notify("error",e.Message);}
            catch(Exception){Notify("error","Sürüm alınamadı. İnternet bağlantınızı kontrol edip daha sonra tekrar deneyin. Planlamaya çevrimdışı devam edebilirsiniz.");}
            finally{checking=false;}
        }else if(action=="install" && pending!=null && pending.Number()>version){
            if(isolated){Notify("error","Özel veri klasörüyle başlatıldığında otomatik kurulum kapalıdır.");return;}
            installing=true;
            view.Enabled=false;
            try{await Install(pending);}
            catch(InvalidDataException e){Notify("error",e.Message);}
            catch(Exception){
                if(planner.HasExited)
                    MessageBox.Show(this,"Yeni sürüm açılamadı. Önceki uygulama dosyasını ve veri yedeğini kontrol edin.",Title);
                else Notify("error","Güncelleme tamamlanamadı. Bağlantıyı, dosya izinlerini ve boş disk alanını kontrol edin.");
            }
            finally{
                installing=false;
                if(planner.HasExited)Close();else view.Enabled=true;
            }
        }
    }
    Process Restart(){
        return Process.Start(new ProcessStartInfo(executable) {
            WorkingDirectory=Path.GetDirectoryName(executable),UseShellExecute=false
        });
    }
    async Task Install(Release r){
        Notify("busy","Windows paketi indiriliyor ve doğrulanıyor…");
        byte[] bytes=await r.Download();
        var staged=executable+"."+Guid.NewGuid().ToString("N")+".tmp";
        var backup=executable+"."+version+"."+DateTime.Now.ToString("yyyyMMddHHmmss")+".bak";
        bool replaced=false;
        try {
            using(var file=new FileStream(staged,FileMode.CreateNew,FileAccess.Write,FileShare.None)){
                file.Write(bytes,0,bytes.Length);
                file.Flush(true);
            }
            Notify("busy","Programlar yedekleniyor ve uygulama yeniden başlatılıyor…");
            string data=Path.Combine(folder,"program.json");
            if(File.Exists(data))File.Copy(data,Path.Combine(folder,"guncelleme-"+version+"-"+DateTime.Now.ToString("yyyyMMddHHmmss")+".json"));
            using(var local=new HttpClient(new HttpClientHandler{UseProxy=false,AllowAutoRedirect=false})){
                local.Timeout=TimeSpan.FromSeconds(8);
                local.DefaultRequestHeaders.Add("X-Sbf-Token",new Uri(url).Fragment.Substring(1));
                using(var response=await local.PostAsync(localOrigin+"/api/stop",new StringContent("{}")))
                    response.EnsureSuccessStatusCode();
            }
            if(!await Task.Run(()=>planner.WaitForExit(8000)))throw new IOException();
            for(int i=0;i<10;i++){
                try {File.Replace(staged,executable,backup);replaced=true;break;}
                catch(IOException){if(i==9)throw;}
                await Task.Delay(300);
            }
            using(var updated=Restart()){
                if(await Task.Run(()=>updated.WaitForExit(4500)))throw new IOException();
            }
        } catch {
            if(planner.HasExited) {
                if(replaced)File.Replace(backup,executable,null);
                using(var previous=Restart()){}
            }
            throw;
        } finally {
            if(File.Exists(staged))File.Delete(staged);
        }
    }
}
