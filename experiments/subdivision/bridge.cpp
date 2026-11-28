#include <opensubdiv/far/topologyDescriptor.h>
#include <opensubdiv/far/topologyRefinerFactory.h>
#include <opensubdiv/far/primvarRefiner.h>
#include <vector>
#include <memory>
#include <cmath>
#include <algorithm>
#ifdef __EMSCRIPTEN__
#include <emscripten/bind.h>
#endif
namespace Far=OpenSubdiv::Far;
struct V{float x=0,y=0,z=0;void Clear(void* = nullptr){x=y=z=0;}void AddWithWeight(V const& v,float w){x+=v.x*w;y+=v.y*w;z+=v.z*w;}};
struct Mesh{std::vector<float> positions;std::vector<int> counts,indices;int error=0;};
Mesh subdivide(std::vector<float> const& p,std::vector<int> const& counts,std::vector<int> const& indices,int levels){
 Mesh out;
 if(p.empty()||p.size()%3||counts.empty()||levels<1||levels>4||p.size()>1500000){out.error=1;return out;}
 size_t total=0;for(int n:counts){if(n<3||n>64){out.error=1;return out;}total+=n;}
 if(total!=indices.size()||total*(1ull<<(2*(levels-1)))>250000){out.error=2;return out;}
 for(float x:p)if(!std::isfinite(x)){out.error=1;return out;}
 size_t offset=0;for(int n:counts){for(int i=0;i<n;i++){int v=indices[offset+i];if(v<0||size_t(v)>=p.size()/3){out.error=1;return out;}for(int j=0;j<i;j++)if(indices[offset+j]==v){out.error=1;return out;}}offset+=n;}
 Far::TopologyDescriptor d;d.numVertices=p.size()/3;d.numFaces=counts.size();d.numVertsPerFace=counts.data();d.vertIndicesPerFace=indices.data();
 OpenSubdiv::Sdc::Options opts;opts.SetVtxBoundaryInterpolation(OpenSubdiv::Sdc::Options::VTX_BOUNDARY_EDGE_ONLY);
 using F=Far::TopologyRefinerFactory<Far::TopologyDescriptor>;
 F::Options fo(OpenSubdiv::Sdc::SCHEME_CATMARK,opts);fo.validateFullTopology=true;
 std::unique_ptr<Far::TopologyRefiner> r(F::Create(d,fo));if(!r){out.error=3;return out;}
 Far::TopologyRefiner::UniformOptions u(levels);u.fullTopologyInLastLevel=true;r->RefineUniform(u);
 std::vector<V> src(p.size()/3);for(size_t i=0;i<src.size();i++)src[i]={p[i*3],p[i*3+1],p[i*3+2]};
 Far::PrimvarRefiner prim(*r);
 for(int l=1;l<=levels;l++){std::vector<V> dst(r->GetLevel(l).GetNumVertices());prim.Interpolate(l,src,dst);src.swap(dst);}
 for(auto v:src){if(!std::isfinite(v.x)||!std::isfinite(v.y)||!std::isfinite(v.z)){out.error=4;return out;}out.positions.insert(out.positions.end(),{v.x,v.y,v.z});}
 auto const& level=r->GetLevel(levels);for(int f=0;f<level.GetNumFaces();f++){auto ids=level.GetFaceVertices(f);out.counts.push_back(ids.size());for(int j=0;j<ids.size();j++)out.indices.push_back(ids[j]);}
 return out;
}
#ifdef __EMSCRIPTEN__
EMSCRIPTEN_BINDINGS(kumar_subdivision){
 using namespace emscripten;
 register_vector<float>("FloatVector");register_vector<int>("IntVector");
 value_object<Mesh>("Mesh").field("positions",&Mesh::positions).field("counts",&Mesh::counts).field("indices",&Mesh::indices).field("error",&Mesh::error);
 function("subdivide",&subdivide);
}
#endif
