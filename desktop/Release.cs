using System;
using System.IO;
using System.IO.Compression;
using System.Linq;
using System.Net.Http;
using System.Security.Cryptography;
using System.Text.RegularExpressions;
using System.Threading.Tasks;
using System.Web.Script.Serialization;

public sealed class Release {
    public const string Repo = "ebucolani24-hub/sbf-plan";
    public const string Page = "https://github.com/"+Repo+"/releases/latest";
    const string Endpoint = "https://api.github.com/repos/"+Repo+"/releases/latest";
    const int MaxPackage = 64*1024*1024;
    public string tag_name {get;set;}
    public string body {get;set;}
    public bool prerelease {get;set;}
    public bool draft {get;set;}
    public Asset[] assets {get;set;}
    public sealed class Asset {
        public string name {get;set;}
        public string digest {get;set;}
        public long size {get;set;}
    }

    public Version Number() {
        if(draft || prerelease || !Regex.IsMatch(tag_name??"", @"\Av[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}\z"))
            throw new InvalidDataException("Sürüm etiketi geçersiz.");
        return new Version(tag_name.Substring(1));
    }
    public Asset Package() {
        string name="SBF-Plan-"+Number()+"-Windows-x64.zip";
        var matches=(assets??new Asset[0]).Where(a=>a.name==name).ToArray();
        if(matches.Length!=1 || matches[0].size<=0 || matches[0].size>MaxPackage ||
            !Regex.IsMatch(matches[0].digest??"", @"\Asha256:[a-fA-F0-9]{64}\z"))
            throw new InvalidDataException("Doğrulanabilir bir Windows paketi bulunamadı.");
        return matches[0];
    }
    static async Task<byte[]> Get(string address,bool binary) {
        using(var http = new HttpClient(new HttpClientHandler {AllowAutoRedirect=false,UseCookies=false})) {
            http.Timeout = TimeSpan.FromSeconds(binary?90:15);
            http.MaxResponseContentBufferSize=binary?MaxPackage:1024*1024;
            http.DefaultRequestHeaders.UserAgent.ParseAdd("EBYU-SBF-Plan");
            http.DefaultRequestHeaders.Accept.ParseAdd(binary?"application/octet-stream":"application/vnd.github+json");
            var next=new Uri(address);
            for(int i=0;i<4;i++){
                using(var response=await http.GetAsync(next)){
                    if(response.IsSuccessStatusCode)return await response.Content.ReadAsByteArrayAsync();
                    var location=response.Headers.Location;
                    if(!binary || location==null || (int)response.StatusCode<300 || (int)response.StatusCode>=400)
                        throw new HttpRequestException();
                    next=new Uri(next,location);
                    if(next.Scheme!="https" || !next.IsDefaultPort || next.UserInfo!="" ||
                        (next.Host!="release-assets.githubusercontent.com" && next.Host!="objects.githubusercontent.com"))
                        throw new InvalidDataException("GitHub dışında bir indirme adresine izin verilmiyor.");
                }
            }
            throw new HttpRequestException();
        }
    }
    public static async Task<Release> Latest(string tag=null) {
        if(tag!=null && !Regex.IsMatch(tag,@"\Av[0-9]{1,6}\.[0-9]{1,6}\.[0-9]{1,6}\z"))throw new InvalidDataException();
        string endpoint=tag==null?Endpoint:"https://api.github.com/repos/"+Repo+"/releases/tags/"+tag;
        string text=System.Text.Encoding.UTF8.GetString(await Get(endpoint,false));
        var release=new JavaScriptSerializer().Deserialize<Release>(text);
        release.Number();
        return release;
    }
    public async Task<byte[]> Download(){
        Asset asset=Package();
        string url="https://github.com/"+Repo+"/releases/download/"+tag_name+"/"+asset.name;
        return Extract(await Get(url,true),asset);
    }
    public static byte[] Extract(byte[] bytes,Asset asset) {
        string hash;
        using(var sha=SHA256.Create())hash="sha256:"+BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","");
        if(bytes.LongLength!=asset.size || !hash.Equals(asset.digest,StringComparison.OrdinalIgnoreCase))
            throw new InvalidDataException("Paketin SHA-256 değeri eşleşmedi. Kurulum iptal edildi.");
        using(var zip=new ZipArchive(new MemoryStream(bytes),ZipArchiveMode.Read)){
            var matches=zip.Entries.Where(e=>e.FullName=="SBF-Plan.exe").ToArray();
            if(matches.Length!=1 || matches[0].Length<128 || matches[0].Length>MaxPackage*2)
                throw new InvalidDataException("Uygulama dosyası bulunamadı.");
            byte[] exe=new byte[matches[0].Length];
            using(var stream=matches[0].Open()){
                int pos=0;
                while(pos<exe.Length){
                    int n=stream.Read(exe,pos,exe.Length-pos);
                    if(n<=0)throw new InvalidDataException("Eksik paket.");
                    pos+=n;
                }
                if(stream.ReadByte()!=-1)throw new InvalidDataException("Geçersiz dosya boyutu.");
            }
            int pe=BitConverter.ToInt32(exe,60);
            if(exe[0]!='M'||exe[1]!='Z'||pe<64||pe>exe.Length-6||BitConverter.ToUInt32(exe,pe)!=0x4550||
                BitConverter.ToUInt16(exe,pe+4)!=0x8664)throw new InvalidDataException("Windows x64 dosyası doğrulanamadı.");
            return exe;
        }
    }
}
