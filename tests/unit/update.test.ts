import {describe,it,expect} from 'vitest';
import {updateLevel,type AppRelease} from '../../apps/client/src/services/update';
const release=(versionCode:number,minSupportedCode=0):AppRelease=>({versionCode,versionName:'x',minSupportedCode,url:'/v1/app/apk/'+versionCode,sha256:'0'.repeat(64),bytes:1,notes:''});
describe('update check',()=>{
  it('offers only a newer build and forces only below the supported minimum',()=>{
    expect(updateLevel(6,null)).toBeNull();
    expect(updateLevel(6,release(0))).toBeNull();
    expect(updateLevel(6,release(6))).toBeNull();
    expect(updateLevel(6,release(5))).toBeNull();
    expect(updateLevel(6,release(7))).toBe('available');
    expect(updateLevel(6,release(7,6))).toBe('available');
    expect(updateLevel(6,release(8,7))).toBe('required');
  });
});
