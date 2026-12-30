using System;
using System.IO;
using System.IO.Compression;
using System.Net;
using System.Security.Cryptography;

static class UpdateChecks {
    static void Reject(Action a) {
        try {a();}catch(InvalidDataException){return;}
        throw new Exception("Invalid update accepted");
    }
    static void Main(string[] args) {
        var r=new Release {tag_name="v0.10.1"};
        if(r.Number()<=new Version(0,9,9))throw new Exception("Version comparison");
        r.draft=true; Reject(()=>r.Number()); r.draft=false;
        r.prerelease=true; Reject(()=>r.Number());r.prerelease=false;
        r.tag_name="v0.10.1/extra";Reject(()=>r.Number());
        r.tag_name="v0.10.1";Reject(()=>r.Package());
        var asset=new Release.Asset {name="SBF-Plan-0.10.1-Windows-x64.zip"};
        r.assets=new[]{asset};
        Reject(()=>r.Package());
        byte[] bytes;
        using(var memory=new MemoryStream()){
            using(var archive=new ZipArchive(memory,ZipArchiveMode.Create,true)){
                using(var file=archive.CreateEntry("SBF-Plan.exe").Open()){
                    byte[] payload = new byte[512];
                    payload[0]=77;payload[1]=90;payload[60]=80;
                    payload[80]=80;payload[81]=69;payload[84]=100;payload[85]=134;
                    file.Write(payload,0,payload.Length);
                }
            }
            bytes=memory.ToArray();
        }
        using(var sha=SHA256.Create())asset.digest="sha256:"+BitConverter.ToString(sha.ComputeHash(bytes)).Replace("-","");
        asset.size=bytes.Length;
        if(Release.Extract(bytes,r.Package()).Length!=512)throw new Exception();
        bytes[0]^=1;Reject(()=>Release.Extract(bytes,r.Package()));
        r.assets=new[]{asset,asset};Reject(()=>r.Package());
        Console.WriteLine("OK: versions, release channel, archive, digest and corruption checks");
        if(args.Length>0 && (args[0]=="--live" || args[0]=="--published")){
            ServicePointManager.SecurityProtocol=SecurityProtocolType.Tls12;
            string tag=args[0]=="--published"?args[1]:null;
            for(int attempt=0;attempt<5;attempt++){
                try{
                    var live=Release.Latest(tag).GetAwaiter().GetResult();
                    if(tag!=null && live.tag_name!=tag)throw new Exception("Wrong release");
                    var result=live.Download().GetAwaiter().GetResult();
                    Console.WriteLine("OK: {0} - verified {1} bytes",live.tag_name,result.Length);
                    break;
                }catch(Exception){if(attempt==4)throw;System.Threading.Thread.Sleep(6000);}
            }
        }
    }
}
